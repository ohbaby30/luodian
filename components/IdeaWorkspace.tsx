"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { isCoreComplete, type AnalysisResult, type PromptTarget } from "@/lib/contracts";
import type { IdeaRecord, PromptRecord, TurnRecord } from "@/lib/repository";
import { copyText } from "@/lib/copy";
import { providerKindLabels, type ProviderKind } from "@/lib/provider";
import { BusyButton, ErrorNotice, Loading, StatusPill, TargetSelect, isAuthRequired, targetLabels } from "./Ui";

type Snapshot = { idea: IdeaRecord; analysis: AnalysisResult | null; turns: TurnRecord[]; prompts: PromptRecord[] };

function ListBlock({ title, values }: { title: string; values: string[] }) {
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-black text-ink">{title}</h3>
      {values.length ? (
        <ul className="list-disc space-y-1 pl-4 text-xs leading-5 text-slate">
          {values.map((value, index) => <li key={`${value}-${index}`}>{value}</li>)}
        </ul>
      ) : (
        <p className="text-xs text-slate/60">暂无</p>
      )}
    </div>
  );
}

function turnIsPending(turn: TurnRecord): boolean {
  return (turn.resolution || (turn.answer?.trim() ? "answered" : "pending")) === "pending";
}

function getActiveStep(snapshot: Snapshot, hasOpenTurn: boolean): 1 | 2 | 3 {
  if (snapshot.prompts.length > 0 || snapshot.idea.status === "finalized") return 3;
  if (snapshot.analysis || hasOpenTurn) return 2;
  return 1;
}

export default function IdeaWorkspace({ id }: { id: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState("");
  const [target, setTarget] = useState<PromptTarget>("general");
  const [includeExtensions, setIncludeExtensions] = useState(false);
  const [copied, setCopied] = useState("");
  const [copyError, setCopyError] = useState("");
  const [providerChoices, setProviderChoices] = useState<ProviderKind[]>([]);
  const autoAnalyzedIdRef = useRef<string | null>(null);

  const load = useCallback(async (): Promise<Snapshot | null> => {
    const response = await fetch(`/api/ideas/${id}`);
    const data = await response.json().catch(() => ({}));
    if (isAuthRequired(response, data)) {
      window.location.href = "/login";
      return null;
    }
    if (!response.ok) throw new Error(data.error || "无法读取想法。");
    setSnapshot(data);
    setTarget(data.idea.target);
    return data as Snapshot;
  }, [id]);

  const analyze = useCallback(async (providerKind?: ProviderKind): Promise<Snapshot | null> => {
    const response = await fetch(`/api/ideas/${id}/analyze`, providerKind
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ providerKind }) }
      : { method: "POST" });
    const data = await response.json().catch(() => ({}));
    if (isAuthRequired(response, data)) {
      window.location.href = "/login";
      return null;
    }
    if (!response.ok) {
      if (data.code === "provider_selection_required") {
        setProviderChoices(data.providerKinds ?? []);
        return null;
      }
      throw new Error(data.error || "无法分析这个想法。");
    }
    setProviderChoices([]);
    setSnapshot(data);
    return data as Snapshot;
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    load().then(async (data) => {
      if (cancelled || !data) return data;
      if (data.analysis || data.idea.archivedAt || data.idea.status === "archived") return data;
      if (autoAnalyzedIdRef.current === id) return data;
      autoAnalyzedIdRef.current = id;
      return analyze();
    }).catch((e) => {
      if (!cancelled) setError(e instanceof Error ? e.message : "无法分析这个想法。");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [analyze, id, load]);

  if (loading) return <Loading label="正在整理想法…" />;
  if (error && !snapshot) return <ErrorNotice message={error} />;
  if (!snapshot) return <ErrorNotice message="找不到这个想法。" />;

  const isArchived = Boolean(snapshot.idea.archivedAt || snapshot.idea.status === "archived");
  const analysis = snapshot.analysis;
  const openTurn = snapshot.turns.find(turnIsPending);
  const completedTurns = snapshot.turns.filter((turn) => !turnIsPending(turn));
  const visibleOpenTurn = !isArchived && analysis?.closureMode !== "forced" ? openTurn : null;
  const canForceFinalize = Boolean(!isArchived && analysis && snapshot.prompts.length === 0 && (analysis.status !== "ready" || openTurn || !isCoreComplete(analysis)));
  const isForcedClosure = analysis?.closureMode === "forced";
  const finalizeDisabled = isArchived
    || !analysis
    || analysis.status !== "ready"
    || (!isForcedClosure && (
      Boolean(openTurn)
      || (analysis.analysisVersion >= 2 && !isCoreComplete(analysis))
      || analysis.gaps.length > 0
      || analysis.openDecisions.length > 0
    ));
  const activeStep = getActiveStep(snapshot, Boolean(visibleOpenTurn));
  const steps = [
    { step: 1, label: "1. 梳理" },
    { step: 2, label: "2. 补缺口" },
    { step: 3, label: "3. 输出 Prompt" },
  ] as const;

  async function chooseProvider(providerKind: ProviderKind) {
    setBusy(true);
    setError("");
    try {
      await analyze(providerKind);
    } catch (e) {
      setError(e instanceof Error ? e.message : "无法分析这个想法。");
    } finally {
      setBusy(false);
    }
  }

  async function sendAnswer(event: React.FormEvent) {
    event.preventDefault();
    if (!openTurn || !answer.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/ideas/${id}/answer`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ turnId: openTurn.id, answer }) });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) { window.location.href = "/login"; return; }
      if (!response.ok) setError(data.error || "回答没有保存。");
      else { setSnapshot(data); setAnswer(""); }
    } catch {
      setError("回答没有保存，请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  }

  async function delegate() {
    if (!openTurn || busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/ideas/${id}/delegate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ turnId: openTurn.id }) });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) { window.location.href = "/login"; return; }
      if (!response.ok) setError(data.error || "委派没有保存。");
      else setSnapshot(data);
    } catch {
      setError("委派没有保存，请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  }

  async function finalize(event: React.FormEvent) {
    event.preventDefault();
    if (busy || finalizeDisabled) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/ideas/${id}/finalize`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target, includeExtensions }) });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) { window.location.href = "/login"; return; }
      if (!response.ok) setError(data.error || "生成提示词失败。");
      else setSnapshot(data.snapshot);
    } catch {
      setError("生成提示词失败，请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  }

  async function forceFinalize() {
    if (!analysis || busy) return;
    if (!window.confirm("仍有未确认的信息。强制收口会把它们记录为开放决策，并让目标 AI 使用保守默认值。要继续吗？")) return;
    if (!window.confirm("最后确认：这些开放决策可能改变结果。仍然强制收口并生成提示词吗？")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/ideas/${id}/force-finalize`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ target, includeExtensions }) });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) { window.location.href = "/login"; return; }
      if (!response.ok) setError(data.error || "强制收口失败。");
      else setSnapshot(data.snapshot);
    } catch {
      setError("强制收口失败，请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  }

  async function archive() {
    if (busy) return;
    if (!confirm("归档这条想法吗？归档后可随时在已归档中查看。")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/ideas/${id}`, { method: "PATCH" });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) { window.location.href = "/login"; return; }
      if (!response.ok) {
        setError(data.error || "归档失败，请稍后重试。");
        return;
      }
      window.location.href = "/";
    } catch {
      setError("归档失败，请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  }

  async function copyPrompt(prompt: PromptRecord) {
    setCopyError("");
    try {
      await copyText(prompt.content);
      setCopied(prompt.id);
      window.setTimeout(() => setCopied(""), 1600);
    } catch (copyFailure) {
      setCopyError(copyFailure instanceof Error ? copyFailure.message : "复制失败，请长按文本选择复制。");
    }
  }

  return (
    <div className="space-y-5">
      {/* Top Action & 3-Step Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={isArchived ? "/archived" : "/"} className="button-secondary">
          {isArchived ? "← 已归档" : "← 看板"}
        </Link>

        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          {steps.map((item, idx) => {
            const isDone = item.step < activeStep;
            const isCurrent = item.step === activeStep;
            const pillClass = isCurrent
              ? (item.step === 3 ? "bg-apricot text-white border-ink" : "bg-cobalt text-white border-ink")
              : isDone
                ? "bg-ink text-white border-ink"
                : "bg-white text-ink border-ink";
            return (
              <div key={item.step} className="flex items-center gap-1.5">
                {idx > 0 && <span className="text-slate">→</span>}
                <span className={`rounded border px-2.5 py-1 ${pillClass}`}>{item.label}</span>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a className="button-secondary" href={`/api/ideas/${id}/export`}>导出 MD</a>
          <a className="button-secondary" href={`/api/ideas/${id}/export?format=json`}>导出 JSON</a>
          {!isArchived && <button type="button" className="button-quiet" disabled={busy} onClick={archive}>归档</button>}
        </div>
      </div>

      {/* Title Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-black tracking-tight text-ink">{snapshot.idea.title}</h1>
          <StatusPill status={snapshot.idea.status} />
        </div>
        {analysis && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="tag">置信度：{analysis.confidence}</span>
            {snapshot.idea.providerKind && <span className="tag">{providerKindLabels[snapshot.idea.providerKind]}</span>}
          </div>
        )}
      </div>

      {error && <ErrorNotice message={error} />}

      {isArchived && (
        <div className="rounded-lg border-2 border-ink bg-white px-4 py-3 text-xs font-semibold text-slate">
          已归档只读模式：可继续查看需求简报、历史问答、复制或导出内容。
        </div>
      )}

      {!isArchived && !analysis && providerChoices.length > 0 && (
        <section className="card p-6">
          <p className="eyebrow mb-2">选择 AI 接口</p>
          <p className="text-sm font-medium text-slate">选定后，后续追问与生成 Prompt 将使用同一组接口。</p>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            {providerChoices.map((providerKind) => (
              <BusyButton key={providerKind} type="button" className="button-primary" busy={busy} busyLabel="正在分析…" onClick={() => chooseProvider(providerKind)}>
                {providerKindLabels[providerKind]}
              </BusyButton>
            ))}
          </div>
        </section>
      )}

      {/* Focused Question Card */}
      {visibleOpenTurn && (
        <section className="card p-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="eyebrow">当前待定问题</span>
            <span className="text-xs font-bold text-slate">第 {visibleOpenTurn.sequence} 轮</span>
          </div>
          <h2 className="text-lg font-black leading-7 text-ink">{visibleOpenTurn.question}</h2>
          <p className="mt-1.5 text-xs font-medium text-slate">原因：{visibleOpenTurn.reason}</p>
          <form onSubmit={sendAnswer} className="mt-4 space-y-3">
            <textarea
              className="textarea min-h-24"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="输入你的决定或补充说明…"
            />
            <div className="flex flex-wrap items-center gap-2.5">
              <BusyButton className="button-primary" busy={busy} busyLabel="处理中…" disabled={!answer.trim()}>
                提交回答
              </BusyButton>
              <BusyButton type="button" className="button-accent" busy={busy} busyLabel="委派中…" onClick={delegate}>
                交给目标 AI
              </BusyButton>
            </div>
          </form>
        </section>
      )}

      {/* Lower Two-Column Brief & Prompt Terminal */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)]">
        <div className="space-y-5">
          {analysis && (
            <section className="card p-5 space-y-4">
              <div className="flex items-center justify-between border-b-2 border-ink/10 pb-3">
                <h2 className="section-title">项目简报</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <ListBlock title="目标" values={[analysis.objective || "暂无"]} />
                <ListBlock title="背景" values={[analysis.background || "暂无"]} />
                <ListBlock title="使用者" values={[analysis.audience || "暂无"]} />
                <ListBlock title="交付物" values={analysis.deliverables} />
                <ListBlock title="范围内" values={analysis.inScope} />
                <ListBlock title="范围外" values={analysis.outOfScope} />
                <ListBlock title="优先级" values={analysis.priorities} />
                <ListBlock title="用户偏好" values={analysis.preferences} />
                <ListBlock title="可选延伸" values={analysis.optionalExtensions} />
                <ListBlock title="已确认事实" values={analysis.facts} />
                <ListBlock title="当前假设" values={analysis.assumptions} />
                <ListBlock title="约束" values={analysis.constraints} />
                <ListBlock title="缺口 / 矛盾" values={[...analysis.gaps, ...analysis.contradictions]} />
                <ListBlock title="风险" values={analysis.risks} />
                <ListBlock title="验收标准" values={analysis.acceptanceCriteria} />
              </div>
              {analysis.delegatedTasks.length > 0 && (
                <div className="border-t-2 border-ink/10 pt-4">
                  <ListBlock title="目标 AI 自行研究 / 决策" values={analysis.delegatedTasks.map((item) => `${item.task}（${item.reason}）`)} />
                </div>
              )}
              {analysis.openDecisions.length > 0 && (
                <div className="border-t-2 border-ink/10 pt-4">
                  <h3 className="mb-1.5 text-xs font-black text-apricot">当前仍需用户决定</h3>
                  <ul className="list-disc space-y-1 pl-4 text-xs leading-5 text-ink">
                    {analysis.openDecisions.map((item, idx) => <li key={`${item}-${idx}`}>{item}</li>)}
                  </ul>
                </div>
              )}
            </section>
          )}

          <section className="card p-5">
            <h2 className="section-title mb-2">原始想法</h2>
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate">{snapshot.idea.rawText}</p>
          </section>

          {completedTurns.length > 0 && (
            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="section-title">历史追问</h2>
                <span className="text-xs font-bold text-slate">{completedTurns.length} 条</span>
              </div>
              <div className="space-y-3">
                {completedTurns.map((turn) => (
                  <article key={turn.id} className="rounded-lg border-2 border-ink bg-slate-50 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-cobalt">问题 {turn.sequence}</span>
                      <span className="tag">{turn.resolution === "delegated" ? "已委派给目标 AI" : "已回答"}</span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-ink">{turn.question}</p>
                    <p className="mt-1 text-xs text-slate">原因：{turn.reason}</p>
                    <p className="mt-2 whitespace-pre-wrap text-xs font-medium leading-5 text-ink">
                      {turn.resolution === "delegated" ? "已交给目标 AI 自行处理。" : turn.answer}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside className="space-y-5">
          {snapshot.prompts.length > 0 && (
            <section className="card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="section-title">最终 Prompt</h2>
                <span className="text-xs font-bold text-apricot">{snapshot.prompts.length} 个版本</span>
              </div>
              {copyError && <div className="mb-3"><ErrorNotice message={copyError} /></div>}
              <div className="space-y-4">
                {snapshot.prompts.map((prompt) => (
                  <article key={prompt.id} className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="tag">{targetLabels[prompt.target] ?? prompt.target}</span>
                        {prompt.includeExtensions && <span className="tag">含可选延伸</span>}
                        <span className="text-[11px] font-semibold text-slate">{new Date(prompt.createdAt).toLocaleString("zh-CN")}</span>
                      </div>
                      <button type="button" className="text-xs font-black text-cobalt hover:underline" onClick={() => copyPrompt(prompt)}>
                        {copied === prompt.id ? "已复制" : "复制"}
                      </button>
                    </div>
                    <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-md border-2 border-ink bg-slate-900 p-3.5 font-mono text-xs leading-6 text-slate-100">
                      {prompt.content}
                    </pre>
                  </article>
                ))}
              </div>
            </section>
          )}

          {!isArchived && (
            <section className="card p-5 space-y-4">
              <h2 className="section-title">收口生成 Prompt</h2>
              {analysis?.optionalExtensions?.length ? (
                <label className="flex items-start gap-2.5 rounded-lg border-2 border-ink bg-slate-50 p-3 text-xs font-semibold leading-5 text-ink">
                  <input className="mt-0.5" type="checkbox" checked={includeExtensions} onChange={(event) => setIncludeExtensions(event.target.checked)} />
                  <span>加入可选延伸到最终 Prompt</span>
                </label>
              ) : null}
              <form onSubmit={finalize} className="space-y-3">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-ink">输出用途</span>
                  <TargetSelect value={target} onChange={setTarget} />
                </label>
                <BusyButton className="button-primary w-full" busy={busy} busyLabel="正在生成…" disabled={finalizeDisabled}>
                  生成最终 Prompt
                </BusyButton>
              </form>
              {canForceFinalize && (
                <div className="rounded-lg border-2 border-apricot bg-pink-50 p-3.5">
                  <p className="text-xs font-medium leading-5 text-ink">若暂不补充剩余问题，可记为开放决策并由目标 AI 采用保守默认值。</p>
                  <button type="button" className="button-secondary mt-2.5 w-full" disabled={busy} onClick={forceFinalize}>
                    强制收口并生成
                  </button>
                </div>
              )}
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
