# 9router-CC

Claude Code 协议转译插件 — 隔离在 9router Git Worktree 中维护

## 架构

- **worktree: `cc-extension`** — Claude Code 扩展代码（只写这里）
- **worktree: `master`** — 9router upstream（只读，git pull 更新）

```
9router/ (master)         9router-cc/ (cc-extension)
└─ 9router 最新代码        ├─ src/app/api/claudecode/   # API routes
   (只读)                  └─ src/lib/claudecode/      # Shim 层
```

## 快速开始

```bash
# 克隆 9router
git clone git@github.com:uwence/9router-cc.git
cd 9router-cc

# 建立 worktree 结构（参考 docs/WORKTREE.md）
git worktree add ../9router cc-extension
```

## API 端点

| Method | Path | 说明 |
|--------|------|------|
| POST | `/claudecode/v1/messages` | Claude Code 消息接口 |
| GET | `/claudecode/v1/models` | 模型列表 |
| POST | `/claudecode/v1/messages/count_tokens` | Token 估算 |

详见 [SPEC.md](./SPEC.md)
