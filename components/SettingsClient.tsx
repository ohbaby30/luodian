"use client";

import React, { useEffect, useRef, useState } from "react";
import { ErrorNotice, Loading, isAuthRequired } from "./Ui";
import { ProviderProfileFields, type ProviderProfileForm } from "./ProviderProfileFields";
import { DEFAULT_PROVIDER_OPTIONS, providerKinds, type ProviderKind, type ProviderOptions } from "@/lib/provider";

type Profile = { principles: string[]; preferences: string[]; constraints: string[]; doNotDo: string[]; defaultContext: string };
type ProfileDraft = { principles: string; preferences: string; constraints: string; doNotDo: string; defaultContext: string };
type Feedback = { kind: "success" | "error"; message: string };

function FeedbackNotice({ feedback }: { feedback: Feedback | null }) {
  if (!feedback) return null;
  const isError = feedback.kind === "error";
  return <div role={isError ? "alert" : "status"} aria-live={isError ? "assertive" : "polite"} className={isError ? "rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm leading-6 text-red-800" : "rounded-2xl border border-moss/20 bg-mist px-4 py-3 text-sm leading-6 text-moss"}>{feedback.message}</div>;
}

export function ProviderTestControl({ kind, feedback, onTest, busy = false }: { kind: ProviderKind; feedback: Feedback | null; onTest: () => void; busy?: boolean }) {
  return <div className="flex flex-wrap items-center gap-3"><button type="button" className="button-secondary shrink-0" disabled={busy} onClick={onTest}>{busy ? "正在测试…" : `测试${kind === "metered" ? "普通 API" : "Token/Coding Plan"} 连接`}</button>{feedback && <FeedbackNotice feedback={feedback} />}</div>;
}

const blankProfileDraft: ProfileDraft = { principles: "", preferences: "", constraints: "", doNotDo: "", defaultContext: "" };
const join = (values: string[]) => values.join("\n");
const split = (value: string) => value.split("\n").map((item) => item.trim()).filter(Boolean);

function profileToDraft(profile: Profile): ProfileDraft {
  return {
    principles: join(profile.principles),
    preferences: join(profile.preferences),
    constraints: join(profile.constraints),
    doNotDo: join(profile.doNotDo),
    defaultContext: profile.defaultContext,
  };
}

function draftToProfile(draft: ProfileDraft): Profile {
  return {
    principles: split(draft.principles),
    preferences: split(draft.preferences),
    constraints: split(draft.constraints),
    doNotDo: split(draft.doNotDo),
    defaultContext: draft.defaultContext,
  };
}

type ProviderProfilesForm = Record<ProviderKind, ProviderProfileForm>;

function blankProviderProfile(): ProviderProfileForm {
  return { providerBaseUrl: "", providerModel: "", providerApiKey: "", hasApiKey: false, providerOptions: { ...DEFAULT_PROVIDER_OPTIONS } };
}

function blankProviderProfiles(): ProviderProfilesForm {
  return { metered: blankProviderProfile(), plan: blankProviderProfile() };
}

function providerProfileFromApi(value: Partial<ProviderProfileForm> | undefined): ProviderProfileForm {
  return {
    providerBaseUrl: value?.providerBaseUrl || "",
    providerModel: value?.providerModel || "",
    providerApiKey: "",
    hasApiKey: Boolean(value?.hasApiKey),
    providerOptions: (value?.providerOptions as ProviderOptions | undefined) ?? { ...DEFAULT_PROVIDER_OPTIONS },
  };
}

function providerPayload(value: ProviderProfileForm) {
  return { providerBaseUrl: value.providerBaseUrl, providerModel: value.providerModel, providerApiKey: value.providerApiKey, providerOptions: value.providerOptions };
}

function sameProviderForm(a: ProviderProfileForm, b: ProviderProfileForm): boolean {
  return a.providerBaseUrl === b.providerBaseUrl
    && a.providerModel === b.providerModel
    && a.providerApiKey === b.providerApiKey
    && a.providerOptions.authMode === b.providerOptions.authMode
    && a.providerOptions.tokenMode === b.providerOptions.tokenMode
    && a.providerOptions.jsonMode === b.providerOptions.jsonMode
    && a.providerOptions.thinkingMode === b.providerOptions.thinkingMode;
}

export default function SettingsClient() {
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>(blankProfileDraft);
  const [provider, setProvider] = useState<ProviderProfilesForm>(blankProviderProfiles());
  const profileDraftRef = useRef(profileDraft);
  profileDraftRef.current = profileDraft;
  const providerRef = useRef(provider);
  providerRef.current = provider;
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingProvider, setSavingProvider] = useState(false);
  const [testingProvider, setTestingProvider] = useState<Record<ProviderKind, boolean>>({ metered: false, plan: false });
  const [profileFeedback, setProfileFeedback] = useState<Feedback | null>(null);
  const [providerSaveFeedback, setProviderSaveFeedback] = useState<Feedback | null>(null);
  const [providerTestFeedback, setProviderTestFeedback] = useState<Record<ProviderKind, Feedback | null>>({ metered: null, plan: null });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [passwordFeedback, setPasswordFeedback] = useState<Feedback | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/api/profile"), fetch("/api/provider")])
      .then(async ([pRes, aRes]) => {
        const p = await pRes.json().catch(() => ({}));
        const a = await aRes.json().catch(() => ({}));
        if (isAuthRequired(pRes, p) || isAuthRequired(aRes, a)) {
          window.location.href = "/login";
          return;
        }
        if (!pRes.ok || !aRes.ok || p.error || a.error) {
          throw new Error(p.error || a.error || "无法读取设置。");
        }
        if (cancelled) return;
        const legacy = { providerBaseUrl: a.providerBaseUrl, providerModel: a.providerModel, hasApiKey: a.hasApiKey, providerOptions: a.providerOptions };
        setProfileDraft(profileToDraft(p.profile));
        setProvider({ metered: providerProfileFromApi(a.profiles?.metered ?? legacy), plan: providerProfileFromApi(a.profiles?.plan) });
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e instanceof Error ? e.message : "无法读取设置。");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, []);

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    setProfileFeedback(null);
    const submitted = { ...profileDraft };
    const payload = draftToProfile(submitted);
    try {
      const response = await fetch("/api/profile", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) { window.location.href = "/login"; return; }
      if (!response.ok) setProfileFeedback({ kind: "error", message: data.error || "个人规则保存失败。" });
      else {
        const savedDraft = profileToDraft(data.profile ?? payload);
        const latestDraft = profileDraftRef.current;
        const keys = Object.keys(savedDraft) as Array<keyof ProfileDraft>;
        const hasConcurrentEdit = keys.some((key) => latestDraft[key] !== submitted[key]);
        setProfileDraft((current) => {
          const next = { ...current };
          for (const key of keys) {
            if (current[key] === submitted[key]) next[key] = savedDraft[key];
          }
          return next;
        });
        setProfileFeedback({
          kind: "success",
          message: hasConcurrentEdit
            ? "个人规则已保存（保存期间的新修改尚未提交，请再次点击保存）。"
            : "个人规则已保存。",
        });
      }
    } catch {
      setProfileFeedback({ kind: "error", message: "个人规则保存失败，请稍后重试。" });
    } finally {
      setSavingProfile(false);
    }
  }

  async function saveProvider(event: React.FormEvent) {
    event.preventDefault();
    if (savingProvider) return;
    setSavingProvider(true);
    setProviderSaveFeedback(null);
    const submitted: ProviderProfilesForm = {
      metered: { ...provider.metered, providerOptions: { ...provider.metered.providerOptions } },
      plan: { ...provider.plan, providerOptions: { ...provider.plan.providerOptions } },
    };
    try {
      const response = await fetch("/api/provider", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profiles: { metered: providerPayload(submitted.metered), plan: providerPayload(submitted.plan) } }) });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) { window.location.href = "/login"; return; }
      if (!response.ok) setProviderSaveFeedback({ kind: "error", message: data.error || "AI 设置保存失败。" });
      else {
        const latest = providerRef.current;
        const hasConcurrentEdit = providerKinds.some((kind) => !sameProviderForm(latest[kind], submitted[kind]));
        setProvider((current) => ({
          metered: {
            ...current.metered,
            providerApiKey: current.metered.providerApiKey === submitted.metered.providerApiKey ? "" : current.metered.providerApiKey,
            hasApiKey: Boolean(submitted.metered.providerApiKey.trim()) || (Boolean(submitted.metered.providerBaseUrl.trim() || submitted.metered.providerModel.trim()) && submitted.metered.hasApiKey),
          },
          plan: {
            ...current.plan,
            providerApiKey: current.plan.providerApiKey === submitted.plan.providerApiKey ? "" : current.plan.providerApiKey,
            hasApiKey: Boolean(submitted.plan.providerApiKey.trim()) || (Boolean(submitted.plan.providerBaseUrl.trim() || submitted.plan.providerModel.trim()) && submitted.plan.hasApiKey),
          },
        }));
        setProviderSaveFeedback({
          kind: "success",
          message: hasConcurrentEdit
            ? "AI 设置已保存（保存期间的新修改尚未提交，请再次点击保存）。"
            : "AI 设置已保存。",
        });
      }
    } catch {
      setProviderSaveFeedback({ kind: "error", message: "AI 设置保存失败，请稍后重试。" });
    } finally {
      setSavingProvider(false);
    }
  }

  async function testProvider(kind: ProviderKind) {
    if (testingProvider[kind]) return;
    setTestingProvider((current) => ({ ...current, [kind]: true }));
    setProviderTestFeedback((current) => ({ ...current, [kind]: null }));
    try {
      const response = await fetch("/api/provider", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ providerKind: kind, profile: providerPayload(provider[kind]) }) });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) { window.location.href = "/login"; return; }
      const feedback = !response.ok
        ? { kind: "error" as const, message: data.error || `${kind === "metered" ? "普通 API" : "Token/Coding Plan"} 连接测试失败。` }
        : { kind: "success" as const, message: `${kind === "metered" ? "普通 API" : "Token/Coding Plan"} 连接测试成功。` };
      setProviderTestFeedback((current) => ({ ...current, [kind]: feedback }));
    } catch {
      setProviderTestFeedback((current) => ({ ...current, [kind]: { kind: "error", message: "AI 接口连接测试失败，请稍后重试。" } }));
    } finally {
      setTestingProvider((current) => ({ ...current, [kind]: false }));
    }
  }

  async function changePassword(event: React.FormEvent) {
    event.preventDefault();
    if (savingPassword) return;
    setSavingPassword(true);
    setPasswordFeedback(null);
    try {
      const response = await fetch("/api/auth/password", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(passwordForm) });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) { window.location.href = "/login"; return; }
      if (!response.ok) setPasswordFeedback({ kind: "error", message: data.error || "访问密码修改失败。" });
      else {
        setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setPasswordFeedback({ kind: "success", message: "访问密码已修改。当前登录仍然有效。" });
      }
    } catch {
      setPasswordFeedback({ kind: "error", message: "访问密码修改失败，请稍后重试。" });
    } finally {
      setSavingPassword(false);
    }
  }

  if (loading) return <Loading />;
  if (loadError) return <ErrorNotice message={loadError} />;
  return (
    <div className="w-full max-w-3xl space-y-8">
      <div>
        <p className="eyebrow mb-3">个人规则</p>
        <h1 className="display-title text-3xl sm:text-4xl">让落点更像你</h1>
        <p className="muted mt-3">这些规则会参与每一次分析，但不会替你确认事实。</p>
      </div>

      <form onSubmit={saveProfile} className="card space-y-5 p-4 sm:p-6">
        <h2 className="section-title">个人规则档案</h2>
        <p className="muted">每行写一条。比如：我重视证据，不喜欢夸张承诺。</p>
        <label className="block"><span className="mb-2 block text-sm font-semibold">原则</span><textarea className="textarea min-h-24" value={profileDraft.principles} onChange={(e) => setProfileDraft({ ...profileDraft, principles: e.target.value })} /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold">表达偏好</span><textarea className="textarea min-h-24" value={profileDraft.preferences} onChange={(e) => setProfileDraft({ ...profileDraft, preferences: e.target.value })} /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold">固定限制</span><textarea className="textarea min-h-24" value={profileDraft.constraints} onChange={(e) => setProfileDraft({ ...profileDraft, constraints: e.target.value })} /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold">不要做什么</span><textarea className="textarea min-h-24" value={profileDraft.doNotDo} onChange={(e) => setProfileDraft({ ...profileDraft, doNotDo: e.target.value })} /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold">默认背景</span><textarea className="textarea min-h-24" value={profileDraft.defaultContext} onChange={(e) => setProfileDraft({ ...profileDraft, defaultContext: e.target.value })} /></label>
        <FeedbackNotice feedback={profileFeedback} />
        <button className="button-primary w-full sm:w-auto" disabled={savingProfile}>{savingProfile ? "正在保存…" : "保存个人规则"}</button>
      </form>

      <form onSubmit={changePassword} className="card space-y-5 p-4 sm:p-6">
        <div><h2 className="section-title">访问密码</h2><p className="muted mt-2">修改后当前登录不会退出；下次登录请使用新密码。</p></div>
        <label className="block"><span className="mb-2 block text-sm font-semibold">当前密码</span><input className="input" type="password" required autoComplete="current-password" value={passwordForm.currentPassword} onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })} /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold">新密码</span><input className="input" type="password" minLength={8} required autoComplete="new-password" value={passwordForm.newPassword} onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })} placeholder="至少 8 位" /></label>
        <label className="block"><span className="mb-2 block text-sm font-semibold">确认新密码</span><input className="input" type="password" minLength={8} required autoComplete="new-password" value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })} /></label>
        <FeedbackNotice feedback={passwordFeedback} />
        <button className="button-primary w-full sm:w-auto" disabled={savingPassword}>{savingPassword ? "正在修改…" : "修改访问密码"}</button>
      </form>

      <form onSubmit={saveProvider} className="card space-y-5 p-4 sm:p-6">
        <div><h2 className="section-title">AI 接口</h2><p className="muted mt-2">可以只填写一组，也可以同时保存两组。API Key 只在保存时提交，网页不会回显已保存的 Key。</p></div>
        {providerKinds.map((kind) => <div key={kind} className="space-y-3"><ProviderProfileFields kind={kind} value={provider[kind]} onChange={(value) => setProvider({ ...provider, [kind]: value })} /><ProviderTestControl kind={kind} feedback={providerTestFeedback[kind]} busy={testingProvider[kind]} onTest={() => testProvider(kind)} /></div>)}
        <div className="flex flex-col gap-3 sm:flex-row"><button className="button-primary w-full sm:w-auto" disabled={savingProvider}>{savingProvider ? "正在保存…" : "保存两组 AI 设置"}</button></div>
        <FeedbackNotice feedback={providerSaveFeedback} />
      </form>
    </div>
  );
}
