"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function MarkdownPreview({ content }: { content: string }) {
  if (!content.trim()) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-sm text-ink-400">
        左边写 Markdown，这里实时显示排版后的样子
      </div>
    );
  }

  return (
    <div className="prose prose-slate prose-sm max-w-none px-7 py-6 leading-7 prose-headings:font-semibold prose-h1:mb-4 prose-h1:text-2xl prose-h2:mt-6 prose-h2:text-xl prose-h3:text-base prose-a:text-indigo-600 prose-blockquote:border-l-2 prose-blockquote:border-indigo-300 prose-blockquote:bg-indigo-50/40 prose-blockquote:px-4 prose-blockquote:py-1 prose-blockquote:not-italic prose-blockquote:text-ink-600 prose-pre:rounded-xl prose-pre:bg-ink-900 prose-pre:text-[13px] prose-pre:text-ink-100 prose-table:text-[13px] prose-th:bg-ink-50 prose-img:rounded-xl">
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
    </div>
  );
}
