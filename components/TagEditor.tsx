"use client";

import { useState } from "react";

type Props = {
  tags: string[];
  onChange: (tags: string[]) => void;
};

export default function TagEditor({ tags, onChange }: Props) {
  const [input, setInput] = useState("");

  function commit(raw: string) {
    const pieces = raw
      .split(/[,，\s]+/)
      .map((t) => t.trim().replace(/^#/, ""))
      .filter(Boolean);
    if (!pieces.length) return;
    const next = Array.from(new Set([...tags, ...pieces])).slice(0, 8);
    onChange(next);
    setInput("");
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((tag) => (
        <span
          key={tag}
          className="group inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-100"
        >
          #{tag}
          <button
            type="button"
            onClick={() => onChange(tags.filter((t) => t !== tag))}
            className="text-indigo-300 transition hover:text-indigo-600"
            aria-label={`删除标签 ${tag}`}
          >
            ×
          </button>
        </span>
      ))}
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            commit(input);
          }
          if (e.key === "Backspace" && !input && tags.length) {
            onChange(tags.slice(0, -1));
          }
        }}
        onBlur={() => commit(input)}
        placeholder={tags.length ? "加标签…" : "输入标签，回车确认"}
        className="w-28 rounded-full border border-dashed border-ink-200 bg-transparent px-2.5 py-1 text-xs text-ink-600 outline-none placeholder:text-ink-300 focus:border-indigo-300"
      />
    </div>
  );
}
