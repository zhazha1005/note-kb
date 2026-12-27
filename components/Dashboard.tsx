"use client";

import { useMemo } from "react";
import Heatmap from "@/components/Heatmap";
import { computeStats, topTags } from "@/lib/stats";
import type { Note } from "@/lib/types";

const pad = (n: number) => String(n).padStart(2, "0");

function shortTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return `今天 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (now.getTime() - d.getTime() < 6 * 86400000) {
    const diff = Math.floor((now.getTime() - d.getTime()) / 86400000);
    return diff <= 1 ? "昨天" : `${diff} 天前`;
  }
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function plain(text: string) {
  return text
    .replace(/[#>*`_\-\[\]()!|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function StatCard({
  label,
  value,
  unit,
  hint,
}: {
  label: string;
  value: number | string;
  unit: string;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border border-ink-200/70 bg-white px-4 py-4 shadow-card transition hover:-translate-y-0.5 hover:border-indigo-200">
      <p className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-ink-400">{label}</p>
      <p className="mt-2 flex items-baseline gap-1">
        <span className="text-[26px] font-bold leading-none tracking-tight text-ink-900 tabular-nums">
          {value}
        </span>
        <span className="text-[11px] text-ink-400">{unit}</span>
      </p>
      <p className="mt-1.5 text-[11px] text-ink-400">{hint}</p>
    </div>
  );
}

export default function Dashboard({
  notes,
  onNew,
  onOpen,
}: {
  notes: Note[];
  onNew: () => void;
  onOpen: (note: Note) => void;
}) {
  const stats = useMemo(() => computeStats(notes), [notes]);
  const tags = useMemo(() => topTags(notes), [notes]);
  const recent = useMemo(
    () =>
      [...notes]
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
        .slice(0, 4),
    [notes],
  );
  const maxTag = tags[0]?.[1] ?? 1;

  const now = new Date();
  const greeting =
    now.getHours() < 6 ? "夜班的间隙，记一句也不错" : now.getHours() < 12 ? "上午好" : now.getHours() < 18 ? "下午好" : "晚上好";

  return (
    <div className="min-h-0 flex-1 overflow-y-auto bg-ink-50/60">
      <div className="mx-auto w-full max-w-[1000px] px-8 py-9">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[10.5px] font-medium uppercase tracking-[0.22em] text-ink-400">
              Workspace / 工作台
            </p>
            <h1 className="mt-2 text-[28px] font-bold leading-tight tracking-tight text-ink-900">
              {greeting}，今天想记点什么？
            </h1>
            <p className="mt-1.5 text-[12.5px] text-ink-400">
              {now.getFullYear()} 年 {now.getMonth() + 1} 月 {now.getDate()} 日 · 共 {stats.total} 篇笔记 ·{" "}
              {stats.words.toLocaleString()} 字 ·{" "}
              {stats.activeDays > 0 ? `已坚持 ${stats.activeDays} 天` : "还没开始记录"}
            </p>
          </div>
          <button
            type="button"
            onClick={onNew}
            className="rounded-xl bg-ink-900 px-4 py-2.5 text-[13px] font-medium text-white shadow-sm transition hover:bg-ink-800 active:scale-[0.99]"
          >
            ＋ 新建笔记
          </button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="笔记总数"
            value={stats.total}
            unit="篇"
            hint={stats.weekCount > 0 ? `本周新增 ${stats.weekCount} 篇` : "本周还没写新的"}
          />
          <StatCard label="总字数" value={stats.words.toLocaleString()} unit="字" hint="Markdown 正文累计" />
          <StatCard label="标签" value={stats.tagCount} unit="个" hint="用来给笔记分类" />
          <StatCard
            label="连续记录"
            value={stats.streak}
            unit="天"
            hint={stats.streak > 0 ? "保持住，别断" : "今天写一篇就起手了"}
          />
        </div>

        <div className="mt-4">
          <Heatmap notes={notes} />
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
          <section className="rounded-2xl border border-ink-200/70 bg-white p-5 shadow-card">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-ink-800">最近编辑</h2>
              <span className="text-[11px] text-ink-300">按更新时间排序</span>
            </div>
            <div className="mt-3 space-y-1.5">
              {recent.length === 0 && (
                <p className="py-6 text-center text-[12px] text-ink-400">还没有笔记，写第一篇吧</p>
              )}
              {recent.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onOpen(n)}
                  className="group flex w-full items-start gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left transition hover:border-ink-200 hover:bg-ink-50"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-400" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      {n.pinned && <span className="text-[10px] text-amber-500">📌</span>}
                      <span className="line-clamp-1 text-[13px] font-semibold text-ink-900 group-hover:text-indigo-700">
                        {n.title || "无标题笔记"}
                      </span>
                    </span>
                    <span className="mt-0.5 line-clamp-1 block text-[11.5px] text-ink-400">
                      {n.summary?.trim() || plain(n.content).slice(0, 60) || "空笔记"}
                    </span>
                  </span>
                  <span className="shrink-0 pt-0.5 text-[10.5px] text-ink-300">{shortTime(n.updated_at)}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-ink-200/70 bg-white p-5 shadow-card">
            <h2 className="text-[13px] font-semibold text-ink-800">标签分布</h2>
            <p className="mt-0.5 text-[11.5px] text-ink-400">用得最多的几个标签</p>
            <div className="mt-3 space-y-2.5">
              {tags.length === 0 && <p className="py-6 text-center text-[12px] text-ink-400">还没有标签</p>}
              {tags.map(([tag, count]) => (
                <div key={tag}>
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="font-medium text-ink-600">#{tag}</span>
                    <span className="text-ink-300 tabular-nums">{count}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-violet-500"
                      style={{ width: `${Math.max(8, (count / maxTag) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <p className="mt-6 text-center text-[11px] text-ink-300">
          Next.js · Supabase · Vercel — 数据存在云端，换台电脑打开同一个网址也还在
        </p>
      </div>
    </div>
  );
}
