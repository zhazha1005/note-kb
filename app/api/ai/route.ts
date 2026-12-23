import { NextResponse } from "next/server";

type Provider = {
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
};

/**
 * 支持三种接法，按优先级取第一个配好的：
 * 1) DEEPSEEK_API_KEY       → DeepSeek（deepseek-chat）
 * 2) ARK_API_KEY            → 火山方舟/豆包（模型名用 ARK_MODEL 指定）
 * 3) AI_BASE_URL + AI_API_KEY → 任何 OpenAI 兼容接口（model 用 AI_MODEL）
 * 密钥全部从环境变量读，永远不进代码、不进 GitHub。
 */
function resolveProvider(): Provider | null {
  const deepseek = process.env.DEEPSEEK_API_KEY;
  if (deepseek) {
    return {
      name: "DeepSeek",
      baseUrl: "https://api.deepseek.com/v1",
      apiKey: deepseek,
      model: process.env.DEEPSEEK_MODEL || "deepseek-chat",
    };
  }

  const ark = process.env.ARK_API_KEY;
  if (ark) {
    return {
      name: "豆包",
      baseUrl: "https://ark.cn-beijing.volces.com/api/v3",
      apiKey: ark,
      model: process.env.ARK_MODEL || "doubao-seed-1-6-250615",
    };
  }

  const base = process.env.AI_BASE_URL;
  const key = process.env.AI_API_KEY;
  if (base && key) {
    return {
      name: "自定义模型",
      baseUrl: base.replace(/\/$/, ""),
      apiKey: key,
      model: process.env.AI_MODEL || "gpt-4o-mini",
    };
  }

  return null;
}

const SYSTEM_PROMPT = `你是一名中文知识管理助手，负责给个人笔记做整理。
请阅读用户给出的笔记，输出严格 JSON（不要 Markdown 代码块、不要多余解释），格式：
{"summary": "不超过 60 字的中文摘要，概括这篇笔记讲了什么、结论是什么", "tags": ["3 到 5 个中文标签"]}
标签要求：每个 2~6 个字，是主题词（如「前端部署」「复习计划」「读书笔记」），不要标点，不要序号，不要泛词（如「笔记」「内容」）。`;

function extractJson(raw: string): { summary?: string; tags?: string[] } {
  const cleaned = raw
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        /* ignore */
      }
    }
    throw new Error("模型返回的不是合法 JSON");
  }
}

export async function GET() {
  const provider = resolveProvider();
  return NextResponse.json({
    configured: Boolean(provider),
    provider: provider?.name ?? null,
    model: provider?.model ?? null,
  });
}

export async function POST(request: Request) {
  let body: { title?: string; content?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "请求体不是合法 JSON" }, { status: 400 });
  }

  const title = (body.title ?? "").trim();
  const content = (body.content ?? "").trim();

  if (!content) {
    return NextResponse.json({ error: "笔记正文是空的，先写点内容" }, { status: 400 });
  }

  const provider = resolveProvider();
  if (!provider) {
    return NextResponse.json(
      {
        error:
          "服务端没有配置 AI 密钥：本地请在 .env.local 加 DEEPSEEK_API_KEY=xxx，线上请在 Vercel 的 Environment Variables 里加同名变量后重新部署。",
      },
      { status: 500 },
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);

  try {
    const response = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${provider.apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: provider.model,
        temperature: 0.3,
        max_tokens: 600,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: `笔记标题：${title || "（未命名）"}\n\n笔记正文：\n${content.slice(0, 6000)}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      return NextResponse.json(
        {
          error: `${provider.name} 接口返回 ${response.status}：${text.slice(0, 300)}`,
        },
        { status: 502 },
      );
    }

    const data = (await response.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = data.choices?.[0]?.message?.content ?? "";
    if (!raw) {
      return NextResponse.json({ error: "模型没有返回内容，稍后再试一次" }, { status: 502 });
    }

    const parsed = extractJson(raw);
    const tags = (parsed.tags ?? [])
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.replace(/^#/, "").replace(/[，。,.、\s]/g, "").trim())
      .filter(Boolean)
      .slice(0, 5);

    return NextResponse.json({
      summary: (parsed.summary ?? "").trim(),
      tags,
      provider: provider.name,
    });
  } catch (err) {
    const message =
      err instanceof Error && err.name === "AbortError"
        ? "AI 接口超时（45 秒），可能是网络问题，重试一次"
        : err instanceof Error
          ? err.message
          : "调用 AI 接口失败";
    return NextResponse.json({ error: message }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
