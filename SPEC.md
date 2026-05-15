# 9router-CC Specification

> Claude Code 协议转译插件 — Git Worktree 插件层架构

**版本:** 1.0.0 · **状态:** Draft · **维护:** cc-extension worktree

---

## 1. Overview

### 1.1 定位

9router-CC 是 9router 的 Claude Code 协议转译插件层，以 Git Worktree 方式隔离维护，不修改 9router 原有代码。

```
┌──────────────────────────────────────────────────────────────┐
│  同一 git 仓库，两个 worktree                                │
│                                                              │
│  9router/ (main)              9router-cc/ (cc-extension)  │
│  └─ git pull upstream          ├─ src/app/api/claudecode/  │
│     (只读，不改)               │   └─ src/lib/claudecode/  │
│                                 └─ CLAUDECODE.md / SPEC.md  │
└──────────────────────────────────────────────────────────────┘
```

### 1.2 核心职责

| 职责 | 说明 |
|------|------|
| 协议解析 | 解析 Claude Code Anthropic Messages API 请求 |
| 请求分类 | 将请求分为 8 种 RequestKind（fast-path / full-inference） |
| 格式归一 | 将 provider 响应（OpenAI/Gemini/GitHub Copilot）归一为 Claude Code 格式 |
| 快速路径 | quota/prefix/suggestion/filepath/count_tokens/warmup 不调用 upstream |
| 全量日志 | 所有请求自动落库，支撑 Claude Code Inspector 调试页面 |

### 1.3 架构原则

- **只做加法**：不改 9router 原代码，shim 层 import 复用 network/proxy
- **Worktree 隔离**：cc-extension worktree 只写 `src/app/api/claudecode/` 和 `src/lib/claudecode/`
- **冲突域最小**：upstream 更新时，冲突只在这两个目录发生

---

## 2. API 端点

### 2.1 端点总览

| Method | Path | RequestKind | Upstream | 说明 |
|--------|------|-------------|----------|------|
| POST | `/claudecode/v1/messages` | `message_create` | ✅ | 正常对话，走 upstream |
| POST | `/claudecode/v1/messages` | `prefix` (max_tokens=1) | ❌ | 命令前缀补全，本地处理 |
| POST | `/claudecode/v1/messages` | `quota` (max_tokens=0) | ❌ | 限额检查，本地处理 |
| POST | `/claudecode/v1/messages` | `suggestion` | ❌ | 代码建议，本地处理 |
| POST | `/claudecode/v1/messages` | `filepath` | ❌ | 文件路径检测，本地处理 |
| POST | `/claudecode/v1/messages/count_tokens` | `count_tokens` | ❌ | 本地 token 估算，已实现 |
| POST | `/claudecode/v1/warmup` | `warmup` | ❌ | 连接预热，本地处理 |
| GET | `/claudecode/v1/models` | `models` | ❌ | 模型列表，本地处理 |

### 2.2 请求格式

Claude Code 发送 Anthropic Messages API 格式：

```json
{
  "model": "claude-3-5-sonnet-latest",
  "messages": [
    { "role": "user", "content": "..." }
  ],
  "max_tokens": 4096,
  "stream": true,
  "system": "...",
  "top_k": 250,
  "top_p": 0.95,
  "temperature": 1.0,
  "thinking": { "type": "enabled", "budget_tokens": 10000 }
}
```

### 2.3 响应格式

Claude Code 期望 Anthropic SSE 流式响应：

```json
// message_start
{ "type": "message_start", "message": { "id": "...", "role": "assistant", "content": [], "stop_reason": null } }

// content_block_start
{ "type": "content_block_start", "index": 0, "content_block": { "type": "title", "name": "title", "title": "ls src" } }

// content_block_delta
{ "type": "content_block_delta", "index": 0, "delta": { "type": "title_delta", "title_delta": "ls src" } }

// message_stop
{ "type": "message_stop" }

// message_delta
{ "type": "message_delta", "delta": { "stop_reason": "end_turn" }, "usage": { "output_tokens": 42 } }
```

### 2.4 RequestKind 检测规则

```
Path 优先级 > Body 信号

Path 包含 "/models"          → models
Path 包含 "/count_tokens"    → count_tokens
Path 包含 "/warmup"          → warmup
Body.max_tokens === 0         → quota
Body.max_tokens === 1         → prefix
Body.metadata.purpose === "suggestion" → suggestion
Body.metadata.purpose === "filepath-detection" → filepath
Otherwise                     → message_create
```

---

## 3. Shim Layer

### 3.1 模块总览

```
src/lib/claudecode/
├── index.js              # Re-exports
├── runtime.js             # parseClaudeCodeRequest() / detectRequestKind()
├── capabilities.js        # Capability Registry → Executor 映射
├── helperPolicies.js      # Per-RequestKind 策略 (timeout / mock / allowTools)
├── titleShim.js           # <title> 标签处理 (native → wrap → fallback)
├── toolShim.js            # tool_use 块归一
├── thinkingShim.js        # thinking/block → strip/convert/pass
├── usageShim.js           # Token 统计归一 (prompt/completion → input/output)
├── stopReasonShim.js      # stop_reason → end_turn/max_tokens 归一
├── providerProfiles.js     # Per-provider 能力配置
└── responseNormalizer.js  # 主入口：串联所有 shim
```

### 3.2 Title Shim — 三段式处理

```
输入文本
  ├─ block.type === "title"     → 直接返回 (native)
  ├─ text 看起来不像 title      → 直接返回 (pass-through)
  └─ 其他                        → wrapInTitle()
                                     { type: "title", name: "title", title: text }
```

**looksLikeTitle() 判断条件：**
- ❌ 以 can't/cannot/unable 开头（拒绝信号）
- ❌ 长度 > 80 字符
- ❌ 包含多个句子（多个 `.!?` 分隔）
- ✅ 以命令开头：`cd `, `ls `, `git `, `npm `, `pip `, `curl `, `mkdir `, `rm `, `cat `, `echo `, `touch `, `mv `
- ✅ 包含路径分隔符 `/` 或 `\` 且长度 < 60
- ✅ 文件名模式：`*.js`, `*.ts`, `*.py`, `*.md`, `*.json`, `*.yml`, `*.sh` 等
- ✅ 短文本（2~30 字符）且无连续空格

### 3.3 Thinking Shim — 三模式

| Mode | 行为 |
|------|------|
| `strip` | 移除所有 `thinking` / `redacted_thought` 块 |
| `convert` | 转为 `{ type: "text", text: "[thinking: ...]" }` |
| `pass` | 原样透传 |

### 3.4 Provider Profiles

| Provider | stopReason | thinking | title | token 校正 |
|----------|------------|----------|-------|------------|
| `anthropic` | native | pass | native | × |
| `openai` | map | strip | wrap | × |
| `gemini-cli` | map | strip | wrap | input × 1.1 |
| `github` | map | strip | wrap | × |

---

## 4. Fast-Path 策略

### 4.1 Helper Lane

| Kind | Timeout | allowTools | onFailure | Mock 响应 |
|------|---------|------------|-----------|-----------|
| `quota` | 2s | ❌ | mock | `"Quota check passed."` |
| `prefix` | 3s | ❌ | mock | `"cd "` |
| `suggestion` | 5s | ❌ | empty | `[]` content |
| `filepath` | 5s | ❌ | local | 从 Command: 解析 |
| `count_tokens` | 3s | ❌ | local | 字符数 ÷ 4 估算 |
| `warmup` | 8s | ❌ | skip | — |

### 4.2 全量推理

`message_create` → 走 upstream，通过 9router 的 executor 调用 provider（Anthropic / OpenAI / Gemini / GitHub）。

---

## 5. Observability

### 5.1 请求落库

所有 Claude Code 请求自动写入 `requestDetails` 表（复用 9router observability）：

```js
{
  provider,       // "anthropic" 等
  model,           // "claude-3-5-sonnet-latest"
  status,          // "success" | "error"
  latency: { totalMs },
  tokens: { input_tokens, output_tokens, total_tokens },
  request: { body, method, url },
  providerRequest: { body },
  providerResponse: { body },
  response: { body },  // 归一化后的响应
}
```

### 5.2 Inspector 页面

`/dashboard/claudecode-inspector` — 请求类型统计 / 协议格式分布 / 单条详情抽屉

---

## 6. Upstream 跟进流程

### 6.1 更新 main worktree

```bash
cd 9router
git checkout master
git pull origin master
```

### 6.2 合并到 cc-extension

```bash
cd ../9router-cc
git rebase master
# 解决 src/app/api/claudecode/ 和 src/lib/claudecode/ 冲突
# 我的改动优先级 > upstream（因为是我维护的功能）
```

### 6.3 冲突处理原则

- **同名文件冲突**：保留我的版本（cc-extension 是我的维护域）
- **依赖路径变了**：`@/lib/network/`, `open-sse/executors/` 等 → 修 import
- **9router 新增了同路径文件**：手动合并，手动决定

---

## 7. 文件清单

### 7.1 cc-extension worktree 新增文件

```
src/app/api/claudecode/
├── v1/
│   ├── messages/route.js         # POST /claudecode/v1/messages
│   ├── models/route.js          # GET /claudecode/v1/models
│   └── messages/count_tokens/route.js  # POST /claudecode/v1/messages/count_tokens
src/lib/claudecode/
├── index.js
├── runtime.js
├── capabilities.js
├── helperPolicies.js
├── titleShim.js
├── toolShim.js
├── thinkingShim.js
├── usageShim.js
├── stopReasonShim.js
├── providerProfiles.js
└── responseNormalizer.js
docs/
└── CLAUDECODE.md                # 快速参考
```

### 7.2 复用的 9router 模块（只读 import）

| 模块 | 用途 |
|------|------|
| `open-sse/executors/index.js` | 获取 executor，buildUrl / buildHeaders / transformRequest |
| `open-sse/services/model.js` | `parseModel()` 解析 model 字符串 |
| `@/lib/db/repos/connectionsRepo.js` | `getProviderConnections()` 获取凭证 |
| `@/lib/db/repos/requestDetailsRepo.js` | `saveRequestDetail()` 写入观测数据 |
| `@/lib/network/` | 代理转发（HTTPPROXY / TLS） |
| `open-sse/` | SSE 流式响应处理 |

---

## 8. Roadmap

| 阶段 | 内容 | 状态 |
|------|------|------|
| **v1.0** | 基本请求分类 + message_create upstream | ✅ |
| **v1.1** | SSE 流式响应（`message_start` / `content_block_delta` 等） | 🔲 |
| **v1.2** | Tool Use 完整支持（tool_use 块处理） | 🔲 |
| **v1.3** | OpenAI / Gemini / GitHub Copilot provider profile | 🔲 |
| **v1.4** | Streaming title delta（`<title>...</title>` 流式输出） | 🔲 |
| **v2.0** | Streaming with thinking block 透传 | 🔲 |

---

## 9. Changelog

### 2026-05-15 — v1.0.0
- 初始化 cc-extension worktree
- 8 种 RequestKind 分类（runtime.js）
- Capability Registry（capabilities.js）
- Helper Lane 快速路径（helperPolicies.js）
- Title Shim / Tool Shim / Thinking Shim / Usage Shim / Stop Reason Shim
- Provider Profiles（Anthropic / OpenAI / Gemini / GitHub）
- Response Normalizer 主入口
- `/claudecode/v1/messages` POST 端点
- `/claudecode/v1/models` GET 端点
- `/claudecode/v1/messages/count_tokens` POST 端点
- Claude Code Inspector dashboard 页面
