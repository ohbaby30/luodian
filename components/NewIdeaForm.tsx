"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { PromptTarget } from "@/lib/contracts";
import { ErrorNotice, TargetSelect, isAuthRequired } from "./Ui";

export default function NewIdeaForm() {
  const router = useRouter();
  const [rawText, setRawText] = useState("");
  const [target, setTarget] = useState<PromptTarget>("general");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/bootstrap")
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok || !data || typeof data.initialized !== "boolean") return;
        if (cancelled) return;
        if (!data.initialized) window.location.href = "/setup";
        else if (!data.authenticated) window.location.href = "/login";
      })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ideas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rawText, target }) });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) { window.location.href = "/login"; return; }
      if (!response.ok) { setError(data.error || "无法保存想法。"); return; }
      router.push(`/ideas/${data.idea.id}`);
    } catch {
      setError("无法保存想法，请检查网络后重试。");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={submit} className="card space-y-5 p-6 sm:p-7"><label className="block"><span className="mb-2 block text-xs font-bold text-ink">想法内容</span><textarea className="textarea min-h-56" autoFocus required value={rawText} onChange={(event) => setRawText(event.target.value)} placeholder="写下你的原始想法，由落点自动梳理结构并追问关键缺口…" /></label><label className="block"><span className="mb-2 block text-xs font-bold text-ink">输出用途</span><TargetSelect value={target} onChange={setTarget} /></label>{error && <ErrorNotice message={error} />}<div className="flex flex-wrap items-center justify-between gap-3"><button type="button" className="button-quiet" onClick={() => router.push("/")}>返回看板</button><button className="button-primary" disabled={busy}>{busy ? "正在打开…" : "记录并分析"}</button></div></form>;
}
