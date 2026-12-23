import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "个人笔记知识库 · Note KB",
  description: "Next.js + Supabase 打造的个人笔记知识库：Markdown 写作、标签检索、AI 摘要与自动标签。",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
