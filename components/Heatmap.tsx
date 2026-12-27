"use client";

import { useMemo } from "react";
import { buildHeatmap } from "@/lib/stats";
import type { Note } from "@/lib/types";

function shade(count: number) {
  if (count < 0) return "bg-transparent";
  if (count === 0) return "bg-ink-100";
  if (count === 1) return "bg-indigo-200";
  if (count === 2) return "bg-indigo-300";
  if (count <= 4) return "bg-indigo-400";
  return "bg-indigo-600";
}

const WEEK_LABELS = ["一", "", "三", "", "五", "", "日"];

export default function Heatmap({ notes }: { notes: Note[] }) {
  const { columns, activeDays } = useMemo(() => buildHeatmap(notes), [notes]);

  return (
    <section className="rounded-2xl border border-ink-200/70 bg-white p-5 shadow-card">
      <div className="flex items-end justify-between">
        <div>
          <h2 className="text-[13px] font-semibold text-ink-800">写作热力图</h2>
          <p className="mt-0.5 text-[11.5px] text-ink-400">
            近一年共 {activeDays} 天有记录，颜色越深当天写得越多
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[10.5px] text-ink-400">
          <span>少</span>
          <span className="h-2.5 w-2.5 rounded-[2px] bg-ink-100" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-indigo-200" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-indigo-300" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-indigo-400" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-indigo-600" />
          <span>多</span>
        </div>
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
        <div className="flex shrink-0 flex-col gap-[3px] pt-[1px] text-[9px] leading-[12px] text-ink-300">
          {WEEK_LABELS.map((w, i) => (
            <span key={i} className="h-[12px] w-3 text-center">
              {w}
            </span>
          ))}
        </div>

        <div className="flex gap-[3px]">
          {columns.map((col, ci) => (
            <div key={ci} className="flex flex-col gap-[3px]">
              {col.map((cell) => (
                <div
                  key={cell.date}
                  title={cell.count < 0 ? "" : `${cell.label} · ${cell.count} 篇`}
                  className={`h-[12px] w-[12px] rounded-[3px] transition hover:ring-2 hover:ring-indigo-300 ${shade(
                    cell.count,
                  )}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
