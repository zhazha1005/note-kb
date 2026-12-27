# 个人笔记知识库 · Note KB

一个用 **Next.js + Supabase + Vercel** 做出来的个人笔记知识库：Markdown 写作、标签分类、关键词搜索、AI 自动摘要与打标签。

## 功能

- **笔记增删改查**：新建、编辑、保存、删除，数据存在 Supabase 云端数据库，换设备打开同一个网址数据都在
- **Markdown 双栏编辑**：左边写、右边实时渲染，支持表格、任务列表、代码块、引用
- **标签分类**：一条笔记最多 8 个标签，侧栏按标签一键筛选
- **关键词搜索**：标题、正文、AI 摘要、标签一起搜，输入即筛
- **AI 摘要与标签**：一键调用大模型，读完整篇笔记后给出 60 字摘要 + 3~5 个标签
- **置顶、导出 .md、字数统计、⌘/Ctrl+S 保存、未保存离开提醒**

## 技术栈

| 层 | 选型 |
| --- | --- |
| 框架 | Next.js 15（App Router）+ React 19 + TypeScript |
| 样式 | Tailwind CSS 3 + @tailwindcss/typography |
| 数据库 | Supabase（PostgreSQL + PostgREST + RLS） |
| AI | DeepSeek / 豆包（火山方舟）/ 任意 OpenAI 兼容接口 |
| 托管 | GitHub + Vercel |

## 目录结构

```
note-kb/
├─ app/
│  ├─ page.tsx            # 主界面：侧栏列表 + 编辑器（客户端组件）
│  ├─ layout.tsx          # 全局布局与元信息
│  ├─ globals.css         # Tailwind 入口 + 全局样式
│  └─ api/ai/route.ts     # 后端接口：POST /api/ai 生成摘要与标签
├─ components/
│  ├─ MarkdownPreview.tsx # Markdown 渲染
│  └─ TagEditor.tsx       # 标签编辑（回车添加、点 × 删除）
├─ lib/
│  ├─ supabase.ts         # Supabase 客户端（读两个公开环境变量）
│  ├─ notes.ts            # 数据访问层：查/增/改/删/置顶
│  └─ types.ts            # Note 类型定义
├─ supabase/schema.sql    # 建表 SQL + RLS 策略，整段粘到 SQL Editor 执行
└─ package.json
```

## 本地运行

```bash
npm install
cp .env.local.example .env.local   # 没有这个文件就手动新建，填两行
npm run dev                        # http://localhost:3000
```

`.env.local`：

```bash
NEXT_PUBLIC_SUPABASE_URL=https://你的项目ID.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxx
DEEPSEEK_API_KEY=sk-xxxxxxxx        # 可选，不配则 AI 按钮会提示未配置
```

> 环境变量是「秘密抽屉」：`.env.local` 已被 `.gitignore` 排除，永远不会进 GitHub。

## 数据库

Supabase 后台 → **SQL Editor** → New query → 粘贴 `supabase/schema.sql` 全文 → Run。
看到 `Success. No rows returned` 即成功，表 `public.notes` 与 4 条 RLS 策略就位。

字段说明：

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| id | bigint | 自增主键 |
| title | text | 标题，空则存「无标题笔记」 |
| content | text | Markdown 正文 |
| summary | text | AI 摘要 |
| tags | text[] | 标签数组，有 GIN 索引 |
| pinned | boolean | 置顶 |
| created_at / updated_at | timestamptz | 创建/更新时间，排序用 |

## 部署到 Vercel

1. 代码推到 GitHub 仓库（`.env.local` 不会跟着走）
2. Vercel → Add New → Project → 导入该仓库，框架自动识别 Next.js
3. **Settings → Environment Variables** 逐个添加：`NEXT_PUBLIC_SUPABASE_URL`、`NEXT_PUBLIC_SUPABASE_ANON_KEY`、`DEEPSEEK_API_KEY`（名字必须和代码里一字不差）
4. Deployments → 最新一条 → ⋯ → **Redeploy**（不加变量就部署，线上一定报错）
5. 拿到 `xxx.vercel.app` 就能用了

绑定自己的域名：Settings → Domains → 输入 `notes.你的域名.com` → 去域名商加一条 **CNAME**，值以 Vercel 页面上显示的为准（本项目实测为 `76de13a4daa335f6.vercel-dns-017.com`，不要照抄旧文档里的 `cname.vercel-dns.com`）；如果 Vercel 要求验证归属，再按提示加一条 **_vercel** 开头的 **TXT** 记录，等 DNS 生效即可。

## 当前上线状态

- 生产地址：https://note-kb-phi.vercel.app
- 自定义域名：https://notes.zhumengke.us.ci （已在 DNSHE 加 CNAME `notes → 76de13a4daa335f6.vercel-dns-017.com`，Vercel 显示 Valid Configuration，证书已签发，实测 200）
- 数据库：Supabase 项目 `note-kb`，表 `public.notes`（RLS 4 条策略）
- AI 摘要：需要在 Vercel 配 `DEEPSEEK_API_KEY`（或 `ARK_API_KEY`）后 Redeploy，未配置时接口返回 `configured:false`，界面按钮会提示未配置，其余功能不受影响

## 出故障了怎么查（五步法）

1. **说清现象**：点哪里、期望什么、实际什么
2. **猜位置**：白屏/按钮没反应 → 前端（F12 Console）；整页 500/部署失败 → Vercel Build/Runtime Logs；数据不对 → Supabase Logs
3. **抓日志**：原样复制，不要自己翻译
4. **喂给 AI**：现象 + 日志 + 相关代码，先问原因再要代码
5. **验证修复**：刷新或重新部署，确认现象消失且没有新报错

常见对照：`permission denied for table notes` → RLS 策略没建；`relation "notes" does not exist` → 表没建或建在了别的 schema；`Invalid API key` → 环境变量名字写错或值有空格；AI 报 401 → 密钥错了或没重新部署。

## 安全说明

当前 RLS 是「匿名 key 可读写」的教学配置，任何拿到网址的人都能读写你的笔记。个人自用够用；如果要给别人访问，务必升级为 Supabase Auth 登录 + `auth.uid()` 策略，做到「一人只能看自己的笔记」。
