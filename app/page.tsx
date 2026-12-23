"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MarkdownPreview from "@/components/MarkdownPreview";
import TagEditor from "@/components/TagEditor";
import { createNote, deleteNote, fetchNotes, togglePin, updateNote } from "@/lib/notes";
import { isSupabaseReady } from "@/lib/supabase";
import { EMPTY_DRAFT, type Note, type NoteDraft } from "@/lib/types";

type Toast = { kind: "ok" | "err" | "info"; text: string };
type ViewMode = "split" | "edit" | "preview";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function formatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return `今天 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  if (d.getFullYear() === now.getFullYear()) {
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  }
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

function snippetOf(note: Note) {
  const text =
    note.summary?.trim() ||
    note.content
      .replace(/[#>*`_\-\[\]()!]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  return text.slice(0, 52) || "空笔记";
}

export default function HomePage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState<NoteDraft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [view, setView] = useState<ViewMode>("split");
  const [toast, setToast] = useState<Toast | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = useCallback((kind: Toast["kind"], text: string) => {
    setToast({ kind, text });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const load = useCallback(async () => {
    if (!isSupabaseReady) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchNotes();
      setNotes(data);
      setFatal(null);
    } catch (err) {
      setFatal(err instanceof Error ? err.message : "读取笔记失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = notes.filter((n) => {
      if (activeTag && !(n.tags ?? []).includes(activeTag)) return false;
      if (!q) return true;
      const hay = [n.title, n.content, n.summary ?? "", (n.tags ?? []).join(" ")]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });
  }, [notes, query, activeTag]);

  const allTags = useMemo(() => {
    const counter = new Map<string, number>();
    notes.forEach((n) => (n.tags ?? []).forEach((t) => counter.set(t, (counter.get(t) ?? 0) + 1)));
    return [...counter.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 16)
      .map(([tag]) => tag);
  }, [notes]);

  const selectNote = (note: Note) => {
    if (dirty && !window.confirm("当前笔记还没保存，切换会丢掉改动，继续吗？")) return;
    setDraft({
      id: note.id,
      title: note.title,
      content: note.content,
      summary: note.summary,
      tags: note.tags ?? [],
    });
    setDirty(false);
  };

  const startNew = () => {
    if (dirty && !window.confirm("当前笔记还没保存，新建会丢掉改动，继续吗？")) return;
    setDraft({ ...EMPTY_DRAFT });
    setDirty(false);
  };

  const save = useCallback(async () => {
    if (!draft || saving) return;
    if (!draft.title.trim() && !draft.content.trim()) {
      notify("info", "空白笔记先写点东西再存");
      return;
    }
    setSaving(true);
    const isNew = draft.id === null;
    try {
      const row = isNew ? await createNote(draft) : await updateNote(draft.id as number, draft);
      setNotes((prev) => [row, ...prev.filter((n) => n.id !== row.id)]);
      setDraft({
        id: row.id,
        title: row.title,
        content: row.content,
        summary: row.summary,
        tags: row.tags ?? [],
      });
      setDirty(false);
      notify("ok", isNew ? "已存入 Supabase" : "已保存");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }, [draft, saving, notify]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => {
      if (!dirty) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [dirty]);

  const remove = async () => {
    if (!draft) return;
    if (draft.id === null) {
      setDraft(null);
      setDirty(false);
      return;
    }
    if (!window.confirm("确定删除这条笔记？删除后无法恢复。")) return;
    try {
      await deleteNote(draft.id);
      setNotes((prev) => prev.filter((n) => n.id !== draft.id));
      setDraft(null);
      setDirty(false);
      notify("ok", "已删除");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "删除失败");
    }
  };

  const onTogglePin = async (note: Note) => {
    try {
      const row = await togglePin(note.id, !note.pinned);
      setNotes((prev) => prev.map((n) => (n.id === row.id ? row : n)));
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "置顶失败");
    }
  };

  const generateWithAI = async () => {
    if (!draft || aiLoading) return;
    if (!draft.content.trim()) {
      notify("info", "先写点内容，AI 才有东西可以读");
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: draft.title, content: draft.content }),
      });
      const data = (await res.json()) as {
        summary?: string;
        tags?: string[];
        error?: string;
      };
      if (!res.ok) throw new Error(data?.error ?? "AI 接口调用失败");
      setDraft((d) =>
        d
          ? {
              ...d,
              summary: data.summary?.trim() || d.summary,
              tags: Array.isArray(data.tags) && data.tags.length
                ? Array.from(new Set(data.tags.map((t) => t.replace(/^#/, "").trim()).filter(Boolean))).slice(0, 6)
                : d.tags,
            }
          : d,
      );
      setDirty(true);
      notify("ok", "AI 已生成摘要和标签，记得保存");
    } catch (err) {
      notify("err", err instanceof Error ? err.message : "AI 调用失败");
    } finally {
      setAiLoading(false);
    }
  };

  const exportMd = () => {
    if (!draft) return;
    const name = (draft.title.trim() || "无标题笔记").replace(/[\\/:*?"<>|]/g, "_");
    const head =
      `# ${draft.title.trim() || "无标题笔记"}\n\n` +
      (draft.tags.length ? `标签：${draft.tags.map((t) => `#${t}`).join(" ")}\n\n` : "");
    const blob = new Blob([head + draft.content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const setDraftField = <K extends keyof NoteDraft>(key: K, value: NoteDraft[K]) => {
    setDraft((d) => (d ? { ...d, [key]: value } : d));
    setDirty(true);
  };

  const activeNote = draft?.id != null ? notes.find((n) => n.id === draft.id) : undefined;

  return (
    <div className="flex h-screen overflow-hidden">
      {/* 侧栏 */}
      <aside className="flex w-[330px] shrink-0 flex-col border-r border-ink-200/70 bg-white/85 backdrop-blur">
        <div className="px-5 pb-3 pt-5">
          <div className="flex items-center gap-2">
            <span className="grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-500 text-[11px] font-bold text-white shadow-sm">
              KB
            </span>
            <div className="leading-tight">
              <h1 className="text-[15px] font-semibold tracking-tight text-ink-900">个人笔记知识库</h1>
              <p className="text-[11px] text-ink-400">Markdown · 标签 · AI</p>
            </div>
          </div>

          <button
            type="button"
            onClick={startNew}
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-ink-900 px-3 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-ink-800 active:scale-[0.99]"
          >
            <span className="text-base leading-none">＋</span> 新建笔记
          </button>

          <div className="relative mt-3">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-300">
              🔍
            </span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索标题、正文、标签"
              className="w-full rounded-xl border border-ink-200 bg-white py-2 pl-9 pr-3 text-[13px] text-ink-700 outline-none transition placeholder:text-ink-300 focus:border-indigo-300 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          {allTags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className={`rounded-full px-2 py-0.5 text-[11px] transition ${
                  activeTag === null
                    ? "bg-ink-900 text-white"
                    : "bg-ink-100 text-ink-500 hover:bg-ink-200"
                }`}
              >
                全部
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                  className={`rounded-full px-2 py-0.5 text-[11px] transition ${
                    activeTag === tag
                      ? "bg-indigo-600 text-white"
                      : "bg-ink-100 text-ink-500 hover:bg-ink-200"
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between px-5 pb-2 pt-1 text-[11px] font-medium uppercase tracking-wider text-ink-400">
          <span>{activeTag ? `#${activeTag}` : "全部笔记"}</span>
          <span>
            {filtered.length}/{notes.length}
          </span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-6">
          {loading && (
            <div className="space-y-2 px-1 py-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-ink-100/80" />
              ))}
            </div>
          )}

          {!loading && filtered.length === 0 && (
            <p className="px-2 py-8 text-center text-xs leading-6 text-ink-400">
              {notes.length === 0
                ? "还没有笔记，点上面的「新建笔记」写第一条"
                : "没有匹配的笔记，换个关键词试试"}
            </p>
          )}

          <div className="space-y-1">
            {!loading &&
              filtered.map((note) => {
                const active = draft?.id === note.id;
                return (
                  <div
                    key={note.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => selectNote(note)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") selectNote(note);
                    }}
                    className={`group cursor-pointer rounded-xl border px-3 py-2.5 transition ${
                      active
                        ? "border-indigo-200 bg-indigo-50/70 shadow-sm"
                        : "border-transparent hover:border-ink-200 hover:bg-ink-50"
                    }`}
                  >
                    <div className="flex items-start gap-1.5">
                      <p
                        className={`line-clamp-1 flex-1 text-[13.5px] font-semibold ${
                          active ? "text-indigo-900" : "text-ink-900"
                        }`}
                      >
                        {note.pinned && <span className="mr-1 text-[11px] text-amber-500">📌</span>}
                        {note.title}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void onTogglePin(note);
                        }}
                        className={`shrink-0 rounded px-1 text-[11px] transition ${
                          note.pinned
                            ? "text-amber-500"
                            : "text-ink-200 opacity-0 group-hover:opacity-100 hover:text-amber-500"
                        }`}
                        title={note.pinned ? "取消置顶" : "置顶"}
                      >
                        ★
                      </button>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-5 text-ink-400">
                      {snippetOf(note)}
                    </p>
                    <div className="mt-1.5 flex items-center gap-1">
                      {(note.tags ?? []).slice(0, 2).map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-ink-100 px-1.5 py-0.5 text-[10px] text-ink-500"
                        >
                          #{tag}
                        </span>
                      ))}
                      <span className="ml-auto text-[10px] text-ink-300">
                        {formatTime(note.updated_at)}
                      </span>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </aside>

      {/* 主区域 */}
      <main className="flex min-w-0 flex-1 flex-col bg-white">
        <header className="flex items-center gap-3 border-b border-ink-200/70 px-6 py-2.5">
          <span className="text-[11px] font-medium text-ink-400">
            {draft ? (draft.id == null ? "新笔记（未保存）" : `笔记 #${draft.id}`) : "工作台"}
          </span>
          <span className="h-3 w-px bg-ink-200" />
          <span className="text-[11px] text-ink-400">
            {notes.length} 篇 · {allTags.length} 个标签
          </span>
          <span className="ml-auto flex items-center gap-1.5 text-[11px]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                !isSupabaseReady ? "bg-rose-400" : dirty ? "bg-amber-400" : "bg-emerald-400"
              }`}
            />
            <span className="text-ink-400">
              {!isSupabaseReady ? "未配置数据库" : dirty ? "有未保存修改" : "已同步"}
            </span>
          </span>
        </header>

        {!isSupabaseReady ? (
          <div className="grid flex-1 place-items-center overflow-y-auto p-8">
            <div className="max-w-xl rounded-2xl border border-amber-200 bg-amber-50/70 p-7">
              <h2 className="text-lg font-semibold text-amber-900">还没连上 Supabase</h2>
              <p className="mt-2 text-sm leading-6 text-amber-800">
                在项目根目录新建 <code className="rounded bg-white px-1.5 py-0.5 text-[12px]">.env.local</code>
                ，填入下面两行后重启 <code className="rounded bg-white px-1.5 py-0.5 text-[12px]">npm run dev</code>：
              </p>
              <pre className="mt-3 overflow-x-auto rounded-xl bg-ink-900 p-4 text-[12px] leading-6 text-ink-100">
{`NEXT_PUBLIC_SUPABASE_URL=https://你的项目ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxx`}
              </pre>
              <p className="mt-3 text-xs leading-5 text-amber-700">
                这两个值在 Supabase 后台 Project Settings → API 里复制；密钥只放环境变量，绝不写进代码和 GitHub。
              </p>
            </div>
          </div>
        ) : fatal ? (
          <div className="grid flex-1 place-items-center p-8">
            <div className="max-w-xl rounded-2xl border border-rose-200 bg-rose-50/70 p-7">
              <h2 className="text-lg font-semibold text-rose-900">读取数据出错</h2>
              <p className="mt-2 break-words text-sm leading-6 text-rose-700">{fatal}</p>
              <p className="mt-3 text-xs leading-5 text-rose-600">
                常见原因：表还没建、RLS 策略没开、环境变量名字写错。去 Supabase 的 SQL Editor 跑一遍
                supabase/schema.sql，再点下面的重试。
              </p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-4 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
              >
                重新读取
              </button>
            </div>
          </div>
        ) : !draft ? (
          <div className="grid flex-1 place-items-center p-8 text-center">
            <div>
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-indigo-50 to-violet-100 text-3xl">
                📝
              </div>
              <h2 className="mt-4 text-lg font-semibold text-ink-800">今天想记点什么？</h2>
              <p className="mt-1.5 text-sm text-ink-400">
                左侧选一篇笔记继续读，或者新建一篇从头写。
              </p>
              <button
                type="button"
                onClick={startNew}
                className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-indigo-700"
              >
                写第一篇笔记
              </button>
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="border-b border-ink-200/70 px-6 pb-3 pt-4">
              <input
                value={draft.title}
                onChange={(e) => setDraftField("title", e.target.value)}
                placeholder="笔记标题"
                className="w-full bg-transparent text-[22px] font-bold tracking-tight text-ink-900 outline-none placeholder:text-ink-200"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                <TagEditor
                  tags={draft.tags}
                  onChange={(tags) => setDraftField("tags", tags)}
                />
                <span className="h-3 w-px bg-ink-200" />
                <span className="text-[11px] text-ink-400">{draft.content.length} 字</span>
                {activeNote && (
                  <span className="text-[11px] text-ink-300">
                    更新于 {formatTime(activeNote.updated_at)}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-ink-200/70 bg-ink-50/50 px-6 py-2">
              <div className="flex rounded-lg bg-ink-100 p-0.5">
                {(
                  [
                    ["split", "分栏"],
                    ["edit", "编辑"],
                    ["preview", "预览"],
                  ] as [ViewMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setView(mode)}
                    className={`rounded-md px-2.5 py-1 text-[12px] transition ${
                      view === mode
                        ? "bg-white font-medium text-ink-900 shadow-sm"
                        : "text-ink-500 hover:text-ink-700"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void generateWithAI()}
                  disabled={aiLoading}
                  className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-[12.5px] font-medium text-indigo-700 transition hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {aiLoading ? "AI 思考中…" : "✨ AI 摘要与标签"}
                </button>
                <button
                  type="button"
                  onClick={exportMd}
                  className="rounded-lg border border-ink-200 px-3 py-1.5 text-[12.5px] text-ink-600 transition hover:bg-ink-50"
                >
                  导出 .md
                </button>
                <button
                  type="button"
                  onClick={() => void remove()}
                  className="rounded-lg border border-transparent px-3 py-1.5 text-[12.5px] text-rose-500 transition hover:bg-rose-50"
                >
                  删除
                </button>
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={saving}
                  className="rounded-lg bg-ink-900 px-3.5 py-1.5 text-[12.5px] font-medium text-white transition hover:bg-ink-800 disabled:opacity-60"
                >
                  {saving ? "保存中…" : "保存 ⌘S"}
                </button>
              </div>
            </div>

            {draft.summary && (
              <div className="flex items-start gap-2 border-b border-indigo-100 bg-indigo-50/50 px-6 py-2">
                <span className="mt-0.5 shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                  AI 摘要
                </span>
                <p className="text-[12px] leading-5 text-indigo-800">{draft.summary}</p>
              </div>
            )}

            <div className="flex min-h-0 flex-1">
              {(view === "split" || view === "edit") && (
                <textarea
                  value={draft.content}
                  onChange={(e) => setDraftField("content", e.target.value)}
                  placeholder={"用 Markdown 写正文…\n\n# 一级标题\n- 列表\n**加粗**、`代码`、> 引用\n| 表格 | 也行 |"}
                  spellCheck={false}
                  className={`h-full resize-none overflow-y-auto bg-white px-6 py-5 font-mono text-[13.5px] leading-7 text-ink-700 outline-none placeholder:text-ink-300 ${
                    view === "split" ? "w-1/2 border-r border-ink-100" : "w-full"
                  }`}
                />
              )}
              {(view === "split" || view === "preview") && (
                <div
                  className={`h-full overflow-y-auto bg-white ${
                    view === "split" ? "w-1/2" : "w-full"
                  }`}
                >
                  <MarkdownPreview content={draft.content} />
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {toast && (
        <div
          className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 animate-fade-in rounded-xl px-4 py-2.5 text-[13px] shadow-card ${
            toast.kind === "ok"
              ? "bg-ink-900 text-white"
              : toast.kind === "err"
                ? "bg-rose-600 text-white"
                : "bg-white text-ink-700 ring-1 ring-ink-200"
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
