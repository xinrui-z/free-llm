# Free LLM APIs

[English](README.md) · **[中文](README-CN.md)**

免费大模型 API 服务商目录：额度和价格均附官方来源，并通过探测监控记录可用状态、响应延迟和 90 天每日历史。

**网站：https://free-llm-site.free-llm-status.workers.dev**

[![在线站点](https://img.shields.io/badge/在线站点-free--llm--site.free--llm--status.workers.dev-22c55e?style=flat-square)](https://free-llm-site.free-llm-status.workers.dev)
[![服务商数量](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Ffree-llm-site.free-llm-status.workers.dev%2Fdata%2Fstatus_summary.json&query=%24.total&label=%E6%9C%8D%E5%8A%A1%E5%95%86&style=flat-square&color=3b82f6)](https://free-llm-site.free-llm-status.workers.dev/)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)

---

## 概览

每个服务商的详情页展示：当前状态、响应延迟、RPM / TPM 限制、模型列表、资料来源，以及 90 天每日探测历史。模型与额度按官方文档和模型 API 维护；健康状态来自私有的 Cloudflare checker Worker。标签页可见时，浏览器每 5 分钟刷新一次状态。

### 页面

| 页面 | 说明 |
|------|------|
| `/` | 服务商目录：先是按规则计算的“探索”表（编程、长上下文、视觉、推理、中国大陆可用、未记录商用限制、免费模型最多、已公布限额最高、OpenAI 兼容、实时可用性），再列出全部免费服务商，支持搜索和排序（默认按最近一次探测延迟从快到慢；没有实时延迟时按免费模型数量）。筛选只通过深链使用，生效时表格上方会显示当前筛选和“Show all”：`?cn=1`（China direct）和 `?com=1`（No commercial restriction listed）读取使用条款标签，另有 `?pub=1`、`?vision=1`、`?oai=1`、`?st=up|issues`。最后是最近变更 |
| `/providers` | 跳转到 `/` 并保留查询参数（动态模式返回 301；静态模式用 JS 或 meta refresh 跳转） |
| `/providers/{id}` | 详情页：按指标和适用范围列出的限额（RPM、TPM、RPD、TPD 等）、使用条款（商用限制、免费层数据使用、中国大陆访问；没有值表示未记录）、模型列表、资料来源、代码示例、每日探测历史 |
| `/models` | 按模型家族浏览免费服务商与已公布额度；可按视觉、推理、编程、256K+ 上下文和已公布限额筛选（支持深链：`?cap=vision,reasoning&long=1&pub=1&provider=groq`） |
| `/models/{family}` | 单个模型家族（如 `/models/glm/`）在各服务商上的免费服务；只为有 2 家以上服务商或 3 条以上免费记录的家族生成 |
| `/pricing` | 对比有官方来源和核实日期的 token 价格，按币种分组 |
| `/configs` | Tools：为选中的服务商生成 LiteLLM 配置；给出填进 Open WebUI、LobeChat、Cursor、Cline、Roo Code、Cherry Studio、Continue 和 OpenCode 的 Base URL、模型 ID 和密钥变量名；另有兼容性表格，列出每个工具的支持程度，包括暂不提供配置的工具（Claude Code、Codex CLI）。免费层限定非商用的服务商默认不勾选；已公布 TPM 低于 30,000 的服务商会标注“可能不够 coding agent 使用” |
| `/changelog` | 服务商状态变更与模型更新记录 |
| `/changelog.json` | 机器可读的变更日志，按日期从新到旧 |
| `/changelog.xml` | 同一份变更日志的 Atom 订阅源（最近 50 条），供 RSS 阅读器订阅 |
| `/data/status_summary.json` | 目录计数（`total` 为 active 服务商数，徽章使用此值），不含探测健康状态 |

---

## 特性

- **健康检查** — 动态模式：checker cron 每 15 分钟运行一次，按各服务商预算抽样探测模型；旧版模式：每个服务商每小时检查一次
- **90 天每日探测历史** — 每格对应一天，按服务商独立展示
- **目录自动维护** — 定时采集官方模型 API，只写入有实际变化的内容（[说明](docs/automatic-catalog.md)）
- **自动变更日志** — 自动记录模型/服务商增删和状态变化；手写条目保存在 `site/src/data/changelog.json`。可通过 `/changelog.xml` 的 Atom 源订阅
- **使用条款** — 服务商详情页、目录筛选和 Tools 页会显示免费层是否限定非商用、服务商是否可能使用免费层数据、API 是否有文档说明可在中国大陆直连，全部来自附有来源的使用条款标签
- **Tools** — 为选中的服务商下载 LiteLLM YAML 配置，或复制 Open WebUI、LobeChat、Cursor、Cline、Roo Code、Cherry Studio、Continue 和 OpenCode 需要的 Base URL、模型 ID 和密钥变量名（以 `site/src/pages/configs/index.astro` 中的 `COMPAT` 列表为准）。非商用服务商默认不勾选，判断规则印在页面上（`site/src/lib/configs.ts`）
- **OpenAI 兼容接口** — 所有收录服务商均支持 `/v1/chat/completions` 格式

---

## “免费”的定义

只有官方文档写明**持续性**免费 API 额度（按日/按月的额度，或明确标价为 0 的模型）的服务商才会标为 `active`。一次性试用金、注册促销和会过期的有限额度都不算；这类服务商标为 `archived`，并保留 `archive_reason` 和来源。`auth: credit_card_required` 表示免费额度需要绑定支付方式。

证据要求：

- `sources` 为可选字段：官方 HTTPS 链接、说明文字和 `checked_at` 日期。这些链接会显示在站点上：服务商详情页把它们列为限额和使用条款的依据，已归档服务商的提示也会链接第一条来源。填写时必须非空且合法。
- 使用条款用标签记录（在线 catalog API 会带上 `tags`，所以不需要新增字段）。每个标签都要有官方依据，写在 `quota_note`、`pricing_note`、`catalog_note` 或某条来源里：
  - `non-commercial`：服务商把免费额度限定为非商用、评估、测试或非生产用途。
  - `free-tier-data-used`：服务商说明免费层的输入或输出可能被用于改进其产品或训练模型。
  - `china-available`：在中国大陆无需代理即可访问其 API。证据须是以下两者之一：服务商文档明确说明；或官方文档显示 API 由中国大陆运营方通过大陆（`.cn`）域名提供。请把该页面加入 `sources`。

  文档没有写明时不加标签；缺少标签表示“未记录”，不表示“允许”。站点通过 `site/src/lib/terms.ts` 读取这些标签。
- 缺失、空白或布尔类型的价格一律不视为 0。模型 API 中 `:free`/`-free` 后缀本身不构成证据；自动判定免费还需要明确的零计费值。
- RPM/TPM 为 `null` 表示未公布或取决于账号，不代表无限，站点显示为 “Not disclosed”。每日上限（RPD、TPD）和按月的额度或 token 预算写进 `quota_note`；官方页面给出明确数字时，同时写进带适用范围的 `limits`。不要据此换算出 TPM。
- 模型能力只来自目录数据（`modalities`，或有文档依据的 `capabilities` 标记）。仅从模型名称推测的能力（如 “-thinking”“coder”）显示为虚线的“名称提示”标签；模型家族标签不会让某个模型被标记为具备该能力。缺失的 modalities 显示为 “Not disclosed”，不会默认当作 text。
- 目录中的 `active` 只表示收录，不代表可用。健康检查用监测账号抽样探测指定模型；无数据、数据过期和账号/额度错误（401/402/403/429）记为 `unknown`，不等同于宕机。站点把最新探测的错误分别标为 “Rate limited”（429）、“Auth failed”（401/403）、“Model unavailable”（404），而不是“宕机”；在最新快照里没有出现的服务商标为 “Not monitored”。每日历史显示当日最差结果，百分比是正常天数 / 已监测天数，不是按时间计算的 SLA。

---

## 贡献指南

静态模式下，每个 provider 都是 [`site/src/data/providers/`](site/src/data/providers/) 目录下的独立 JSON 文件。新增或修改服务商时，编辑（或创建）对应文件，然后提交 Pull Request。CI 在每次 PR 时自动运行校验。线上站点使用动态模式，这些文件是在线目录的初始数据和故障回退快照：合并后的改动要等维护者同步到在线目录后才会在线上生效，维护者也会定期把在线目录导出回这个目录。

### 步骤

1. Fork 本仓库
2. **新增 provider** — 创建 `site/src/data/providers/<id>.json`（字段见下方），并将 `<id>` 按服务商名称的字母序加入 `_order.json`（目录按名称字母序排列，不置顶任何服务商）
3. **修改 provider** — 编辑对应的 `site/src/data/providers/<id>.json`
4. 本地运行 `npm run validate`
5. 提交 Pull Request

### 服务商字段说明

规则以 [`scripts/lib/catalog-validation.mjs`](scripts/lib/catalog-validation.mjs) 为准，命令行、同步任务、站点和 checker Worker 共用这一份校验库。

```jsonc
{
  "id": "my-provider",              // 与文件名一致：小写字母、数字、连字符
  "name": "My Provider",
  "description": "一句话描述。",     // 文本字段必须是字符串
  "base_url": "https://api.example.com/v1",  // HTTPS，末尾不加斜杠，不含 {占位符}
  "signup_url": "https://example.com/keys",  // 可选，HTTPS
  "website_url": "https://example.com",      // 可选，HTTPS
  "logo": "https://example.com/logo.svg",    // 可选，HTTPS；推荐正方形 SVG
  "status": "active",               // active | archived
  "auth": "required",               // required | optional | none | credit_card_required
  "latency_ms": null,               // 留 null，由 checker 填写
  "rpm": 20,                        // 服务商级每分钟请求数，未公布填 null
  "tpm": 20000,                     // 服务商级每分钟 token 数，未公布填 null
  "context_window": "128K",         // 可选字符串：最大上下文长度
  "tags": ["openai-compatible"],
  "top_models": ["model-id-1"],     // 1–5 个不重复的 ID，必须是 models 中未弃用的模型
  "model_order": ["model-id-1"],    // 可选：在服务商页面置顶显示的模型，其余按 models 顺序
  "models": [                       // 非空，ID 不重复；数组顺序即显示顺序（自动同步时为接口返回顺序）
    {
      "id": "model-id-1",           // API 请求中使用的模型 ID
      "name": "Model Name",
      "context_window": "128K",     // 可选字符串
      "max_output_tokens": "8K",    // 可选字符串：官方公布的最大输出长度
      "modalities": ["text"],       // text | vision | code | embedding；未知时不填（不会默认）
      "capabilities": {             // 可选；只填有文档依据的 true / false，未知的不填
        "reasoning": true, "tool_calling": true, "structured_output": false
      },
      "rpm": 20,                    // 非负数或 null
      "tpm": 20000,                 // 非负数或 null
      "status": "active",           // active | deprecated
      "pricing": {                  // 可选：标准付费价格，单位为每百万 token
        "input_per_million": 0.5,
        "output_per_million": 1.5,
        "currency": "USD",          // ISO 4217 币种代码
        "source_url": "https://example.com/pricing",
        "checked_at": "2026-11-16", // 不能是未来日期
        "valid_until": "2026-12-31" // 可选：促销价的最后一天
      }
    }
  ],
  "paid_models": [],                // 可选，结构同上；用于付费价格对比，ID 不能与 models 重复
  "sources": [                      // 可选；填写时不能为空
    { "label": "Official free tier", "url": "https://example.com/pricing", "checked_at": "2026-11-16" }
  ],
  "limits": [                       // 可选：每个已公布的数字一条，并注明适用范围
    // metric：rpm | tpm | rpd | tpd | requests_per_month | tokens_per_month | concurrent_requests
    // scope： provider（整个免费层统一）| account（按账号/组织）| model（每个模型单独计数）| key（按 API Key）
    // value 必须是官方公布的数字；未知的限额不要填（不能写 0 或很大的占位数）
    { "metric": "rpd", "value": 1000, "scope": "model", "note": "Free plan", "source_url": "https://example.com/limits", "checked_at": "2026-11-16" }
  ],
  "last_verified": "2026-11-16",    // YYYY-MM-DD：人工核实政策的日期
  "catalog_checked_at": "2026-11-16", // 可选，由自动同步写入
  "quota_note": "每月额度……",        // 可选字符串：quota_note、catalog_note、archive_reason、pricing_note
  "geo_restrictions": [],           // 例如 ["requires-vpn-in-china"]
  "api_key_env": "MY_PROVIDER_API_KEY" // 可选：checker 的 secret 名称，必须在 Worker 白名单内
}
```

`last_verified`、`catalog_checked_at` 和所有 `checked_at` 必须是真实日期，且不能晚于今天（容许 1 天时区差）。`npm run validate` 会以 `warning:` 前缀提示但不报错的情况：active 服务商的 `last_verified` 超过 90 天，或价格在 30 天内到期。`valid_until` 已过期时 PR 校验失败，直到更新或删除该价格；部署和定时同步只给出 warning。校验还覆盖 `_order.json`、`changelog.json` 中的 provider ID、`catalog/sources.json` 和 `catalog/state/*.json`。删除某个仍被 `changelog.json` 引用的服务商时，要把它的 ID 加进校验库的 `REMOVED_PROVIDER_IDS`。

`api_key_env` 只是 checker 的 secret 名称，站点上不会显示。代码示例和 Tools 配置里的密钥变量名由服务商 ID 推出：转成大写，非字母数字的连续字符换成 `_`，再加 `_API_KEY`（例如 `google-ai-studio` → `GOOGLE_AI_STUDIO_API_KEY`）。从 2026-11-24 起所有服务商都按这条规则，所以 Google AI Studio 的示例里变量名从 `GOOGLE_API_KEY` 改成了 `GOOGLE_AI_STUDIO_API_KEY`，API Key 本身不变。

**可用标签：** `openai-compatible` · `aggregator` · `multi-provider` · `multi-model` · `fast-inference` · `vision` · `thinking` · `reasoning` · `function-call` · `code` · `embedding` · `embed` · `rag` · `rerank`，以及使用条款标签 `non-commercial` · `free-tier-data-used` · `china-available`（见上文证据要求）。`deepseek`、`llama` 这类模型家族标签，只有在列出的免费模型属于该家族时才会显示在服务商页面上；该家族不再有免费模型时，请删除这个标签。

### 提交前检查

- [ ] `id` 唯一，且仅含小写字母、数字和连字符
- [ ] `base_url` 为 HTTPS，末尾没有斜杠
- [ ] `top_models` 中的 ID 都是 `models` 里未弃用的模型
- [ ] `sources` 链接到支撑免费额度、限额和价格的官方页面
- [ ] `last_verified` 是你核实上述内容的日期，只在核实后更新（见[维护说明](docs/maintenance.md)）
- [ ] 该服务商有持续性免费额度，而非仅限试用赠送
- [ ] 如果填写了 `api_key_env`，它必须在 checker Worker 的白名单内

---

## 开发

需要 **Node.js 24** 或更高版本（见 `.node-version`）。

```bash
npm ci --prefix site
npm run check
cd site
npx playwright install chromium   # 或设置 PW_CHROME_PATH 使用本机 Chrome
npm run test:e2e                  # 静态页面
npm run test:dynamic              # 动态模式，使用假 catalog API
npm run dev                       # http://localhost:4321
```

`npm run check` 包含目录校验、逻辑回归、Astro 类型检查和生产构建。浏览器测试使用独立的构建目录和模拟的监测接口，不消耗服务商额度。

开发服务器读取 `site/src/data/providers/`（由 `index.ts` 聚合）。如需 checker Worker 的实时状态，把 `site/.env.local.example` 复制为 `site/.env.local` 并设置 `PUBLIC_STATUS_WORKER_URL`。

`npm run catalog:sync` 预览已配置官方模型 API 带来的变化，加 `--write` 保存。见[自动维护说明](docs/automatic-catalog.md)。

### 变量

| 变量 | 设置位置 | 用途 |
|------|----------|------|
| `CATALOG_MODE` | 仓库 variable / 构建环境 | `static`（未设置时的默认值）或 `dynamic`，其他值会导致构建失败。线上站点使用 `dynamic` 模式 |
| `PUBLIC_STATUS_WORKER_URL` | 仓库 secret / 构建环境 / `site/.env.local` | 浏览器读取状态和变更日志的 checker 地址；动态模式下也是 catalog 的兜底地址 |
| `CATALOG_API_URL` | 站点 Worker 运行时变量（或构建环境） | 站点 Worker 没有 `CHECKER` 服务绑定时（`astro dev`，或用 `CATALOG_CHECKER_BINDING=off` 构建），动态渲染通过 HTTP 读取的 catalog API 地址，默认使用 `PUBLIC_STATUS_WORKER_URL` |
| `CATALOG_CHECKER_BINDING` | 构建环境 | `on`（默认）或 `off`；设为 `off` 时，动态站点忽略 `CHECKER` 绑定，始终使用 `CATALOG_API_URL` |
| `CATALOG_CACHE_TTL_MS` | 站点 Worker 运行时变量（或构建环境） | 动态模式下每个隔离实例的目录缓存时间，默认 60000，`0` 表示不缓存 |
| `PUBLIC_SITE_URL` | 仓库 variable / 构建环境 | 站点正式地址，用于 canonical、sitemap 和 `robots.txt` |
| `ANALYTICS_PROVIDER` → `PUBLIC_ANALYTICS_PROVIDER` | 仓库 variable / 构建环境 | 设为 `umami` 时加载不使用 Cookie 的 [Umami](https://umami.is) 统计（见 `site/src/lib/analytics.ts`）；为空（默认）时不加载；`debug`（e2e 测试用）把事件记录到 `window.__analytics` |
| `ANALYTICS_SITE_ID` → `PUBLIC_ANALYTICS_SITE_ID` | 仓库 variable / 构建环境 | Umami 网站 ID，使用 `umami` 时必填。`PUBLIC_ANALYTICS_SRC` 可覆盖统计脚本地址 |
| `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` → `PUBLIC_…` | 仓库 variable / 构建环境 | `google-site-verification` / `msvalidate.01` meta 标签的内容（Search Console、Bing Webmaster Tools） |
| `CATALOG_ALLOW_EXPIRED` | 构建环境 | 设为 `1` 时促销价过期只报 warning（部署和同步使用） |
| `CATALOG_TEST_PORT` | 本地 e2e | 动态测试中假 catalog API 的端口（默认 4334） |
| `PW_CHROME_PATH` | 本地 e2e | 使用本机 Chrome，而不是 Playwright 自带的 Chromium |

---

## 自部署

本项目运行在 Cloudflare 免费套餐内。

### 静态模式（构建默认值）

```bash
npm ci --prefix site
npm --prefix site run build
cd site && npx wrangler pages deploy dist --project-name=your-project-name
```

站点根据 provider JSON 预渲染后部署到 Cloudflare Pages，没有 Worker 也能运行（状态显示为 unknown）。构建时设置 `PUBLIC_STATUS_WORKER_URL` 即可显示实时状态。

### 动态模式

页面在 Cloudflare Workers 上按请求渲染，目录来自 catalog API（`GET /api/catalog`），新增服务商无需重新构建。设置 `CATALOG_MODE=dynamic` 即可。`free-llm-site` Worker 通过 [`site/wrangler.jsonc`](site/wrangler.jsonc) 里的 `CHECKER` 服务绑定读取 `free-llm-checker` 的目录：同一账号下的 `workers.dev` Worker 之间不能直接用 HTTP 互相请求，所以要先部署 checker。浏览器仍然通过 HTTPS 直接请求 checker 公开的 `/api/status` 和 `/api/changelog`。没有绑定时（`astro dev`），站点改用 `CATALOG_API_URL`。生产构建在本地预览时也带着这个绑定，本机没有运行 `free-llm-checker` 时会显示内置快照；构建时设 `CATALOG_CHECKER_BINDING=off`，预览才会读取 `CATALOG_API_URL`。目录不可用或数据无效时，页面先回退到最近一次校验通过的目录，再回退到打包的 provider JSON，并显示提示。

线上站点以动态模式运行在 https://free-llm-site.free-llm-status.workers.dev，旧地址 https://free-llm-apis.pages.dev 会 301 跳转过去（见 [`redirect/`](redirect/README.md)）。

### GitHub Actions 密钥

| 密钥名 | 用途 |
|--------|------|
| `CLOUDFLARE_API_TOKEN` | 部署到 Cloudflare Pages（静态）或 Workers（动态） |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare 账号 ID |
| `PUBLIC_STATUS_WORKER_URL` | 构建时注入，浏览器读取实时状态 |
| `WORKER_URL` | checker 地址，部署时用于同步目录、变更日志和刷新探测 |
| `REFRESH_SECRET` | 仅供部署使用：只能同步目录、变更日志和刷新探测，无法访问任何管理接口 |

状态检查 Worker 不包含在本仓库中，属于私有基础设施，负责健康检查并提供只读的公开接口 `/api/status`、`/api/changelog` 和 `/api/catalog`。你可以自行实现兼容的 API，也可以不配置 `PUBLIC_STATUS_WORKER_URL`，以不带实时状态的静态站点运行。

---

## 技术栈

| 层次 | 技术 |
|------|------|
| 前端 | [Astro](https://astro.build) v7 + [Tailwind CSS](https://tailwindcss.com) v4 |
| 托管 | [Cloudflare Pages](https://pages.cloudflare.com)（静态）或 Cloudflare Workers（动态） |
| 健康检查 | Cloudflare Workers cron（私有）：旧版模式用 KV，动态模式用 D1 + KV |
| CI/CD | GitHub Actions |
| 数据 | `site/src/data/` 和 `catalog/` 中的 JSON；动态模式下为 D1 中的目录版本 |

---

## 架构

```
sync-catalog.yml（静态模式，目前手动触发；每 6 小时的定时任务可随时启用）
  ├── collect：采集官方模型 API 并生成变更（只读，不运行 npm）
  ├── check：  对生成的变更运行 npm run check
  └── publish：提交实际变化；provider 文件有变化时触发 Deploy

GitHub 仓库（site/src/data/providers/*.json、catalog/）
        │ push 到 main / 手动触发
        ▼
  Deploy 工作流
  ├── npm run check + 浏览器测试
  ├── 静态：目录和变更日志同步到 checker KV，gen-changelog.mjs
  └── 静态：astro build → Pages  |  动态：astro build → Workers

Checker Worker（私有，cron 每 15 分钟）
  ├── 旧版（无 D1）：每个服务商每小时检查一次，状态存入 KV
  ├── 动态（D1）：  来源同步 / 服务商发现，按预算探测模型
  └── 提供 /api/status、/api/changelog（动态模式另有 /api/catalog）

浏览器
  └── 请求 /api/status，更新状态标识，无需重新构建
```

---

## 许可证

[MIT](LICENSE) © 2026
