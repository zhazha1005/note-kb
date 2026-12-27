import type { Note } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/** 本地时区的 YYYY-MM-DD，用来做「按天」聚合（不能用 toISOString，那是 UTC） */
export function dayKey(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export type HeatCell = { date: string; count: number; label: string };

/**
 * 生成 GitHub 风格的热力图网格：以周一为一行的开始，最后一列包含今天。
 * 行 = 周一…周日，列 = 周
 */
export function buildHeatmap(notes: Note[], weeks = 53) {
  const counts = new Map<string, number>();
  for (const n of notes) {
    const k = dayKey(new Date(n.updated_at));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }

  const today = startOfDay(new Date());
  const start = startOfDay(today);
  start.setDate(start.getDate() - (weeks * 7 - 1));
  // 对齐到周一
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));

  const columns: HeatCell[][] = [];
  const cursor = new Date(start);
  let max = 1;

  while (cursor <= today) {
    const col: HeatCell[] = [];
    for (let i = 0; i < 7; i++) {
      const k = dayKey(cursor);
      const count = cursor <= today ? counts.get(k) ?? 0 : -1; // -1 = 未来格子
      if (count > max) max = count;
      col.push({
        date: k,
        count,
        label: `${cursor.getMonth() + 1}月${cursor.getDate()}日`,
      });
      cursor.setDate(cursor.getDate() + 1);
    }
    columns.push(col);
  }

  return { columns, max, activeDays: counts.size };
}

export type Stats = {
  total: number;
  words: number;
  tagCount: number;
  streak: number;
  weekCount: number;
  activeDays: number;
};

export function computeStats(notes: Note[]): Stats {
  let words = 0;
  const tags = new Set<string>();
  const days = new Set<string>();

  for (const n of notes) {
    words += n.content.replace(/\s/g, "").length;
    (n.tags ?? []).forEach((t) => tags.add(t));
    days.add(dayKey(new Date(n.updated_at)));
  }

  // 连续记录天数：从今天往前数（今天还没写就从前一天开始算，避免早上打开就变 0）
  const cursor = startOfDay(new Date());
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // 本周新增：以周一为起点
  const monday = startOfDay(new Date());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekCount = notes.filter((n) => new Date(n.created_at) >= monday).length;

  return {
    total: notes.length,
    words,
    tagCount: tags.size,
    streak,
    weekCount,
    activeDays: days.size,
  };
}

export function topTags(notes: Note[], limit = 6) {
  const counter = new Map<string, number>();
  notes.forEach((n) => (n.tags ?? []).forEach((t) => counter.set(t, (counter.get(t) ?? 0) + 1)));
  return [...counter.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
}
