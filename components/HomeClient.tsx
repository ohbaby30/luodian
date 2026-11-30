"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "./AppShell";
import { BusyButton, ErrorNotice, Loading, StatusPill, TargetSelect, isAuthRequired, targetLabels } from "./Ui";
import { groupKanbanIdeas, type HomeIdea } from "@/lib/home";
import type { PromptTarget } from "@/lib/contracts";

type Idea = HomeIdea & { title: string; rawText: string; target: PromptTarget; status: string; createdAt: string; updatedAt: string };

export default function HomeClient() {
  const router = useRouter();
  const [state, setState] = useState<{ loading: boolean; ideas: Idea[]; error?: string }>({ loading: true, ideas: [] });
  const [rawText, setRawText] = useState("");
  const [target, setTarget] = useState<PromptTarget>("general");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    fetch("/api/bootstrap")
      .then(async (response) => {
        const data = await response.json().catch(() => null);
        if (!response.ok || !data || typeof data.initialized !== "boolean") {
          throw new Error(data?.error || "无法读取落点状态。");
        }
        if (!data.initialized) window.location.href = "/setup";
        else if (!data.authenticated) window.location.href = "/login";
        else setState({ loading: false, ideas: data.ideas ?? [] });
      })
      .catch((error) => setState({ loading: false, ideas: [], error: error instanceof Error ? error.message : "无法读取落点状态。" }));
  }, []);

  async function quickCreate(event: React.FormEvent) {
    event.preventDefault();
    if (!rawText.trim() || submitting) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const response = await fetch("/api/ideas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rawText: rawText.trim(), target }),
      });
      const data = await response.json().catch(() => ({}));
      if (isAuthRequired(response, data)) {
        window.location.href = "/login";
        return;
      }
      if (!response.ok) {
        setSubmitError(data.error || "无法保存想法。");
        return;
      }
      router.push(`/ideas/${data.idea.id}`);
    } catch {
      setSubmitError("无法保存想法，请检查网络后重试。");
    } finally {
      setSubmitting(false);
    }
  }

  if (state.loading) return <main className="shell"><div className="shell-inner pt-24"><Loading label="正在打开落点…" /></div></main>;
  if (state.error) return <main className="shell"><div className="shell-inner pt-24"><ErrorNotice message={state.error} /></div></main>;

  const kanban = groupKanbanIdeas(state.ideas);
  const columns = [
    { key: "draft", title: "待分析", titleClass: "text-slate", items: kanban.draft },
    { key: "active", title: "补缺口", titleClass: "text-cobalt", items: kanban.active },
    { key: "finalized", title: "已有提示词", titleClass: "text-apricot", items: kanban.finalized },
  ];

  return (
    <AppShell>
      <section className="card mb-6 p-4">
        <form onSubmit={quickCreate} className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            className="input flex-1"
            type="text"
            value={rawText}
            onChange={(event) => setRawText(event.target.value)}
            placeholder="快速记录一个想法…"
            aria-label="快速记录想法"
          />
          <TargetSelect value={target} onChange={setTarget} className="input sm:w-44 shrink-0" />
          <div className="flex items-center gap-2 shrink-0">
            <BusyButton className="button-primary flex-1 sm:flex-none whitespace-nowrap" busy={submitting} busyLabel="创建中…" disabled={!rawText.trim()}>
              记录并分析
            </BusyButton>
            <Link href="/ideas/new" className="button-quiet whitespace-nowrap">长文录入</Link>
          </div>
        </form>
        {submitError && <div className="mt-3"><ErrorNotice message={submitError} /></div>}
      </section>

      <section className="grid grid-cols-1 gap-5 md:grid-cols-3" aria-label="想法看板">
        {columns.map((column) => (
          <div key={column.key}>
            <div className="mb-3 flex items-center justify-between px-1">
              <h2 className={`text-xs font-black tracking-wider ${column.titleClass}`}>{column.title}</h2>
              <span className="rounded border border-ink bg-white px-2 py-0.5 text-xs font-bold text-ink">{column.items.length}</span>
            </div>
            <div className="space-y-3">
              {column.items.length === 0 ? (
                <div className="idea-empty">暂无</div>
              ) : (
                column.items.map((idea) => (
                  <Link key={idea.id} href={`/ideas/${idea.id}`} className="board-card">
                    <div className="flex items-start justify-between gap-2.5">
                      <h3 className="text-sm font-black leading-5 text-ink">{idea.title}</h3>
                      <StatusPill status={idea.status} />
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate">{idea.rawText}</p>
                    <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-slate">
                      <span>{targetLabels[idea.target]}</span>
                      <span>{new Date(idea.createdAt).toLocaleDateString("zh-CN")}</span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        ))}
      </section>
    </AppShell>
  );
}
