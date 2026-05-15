import { NextResponse } from "next/server";
import { parseClaudeCodeRequest, isFastPath } from "@/lib/claudecode/runtime.js";
import { getPolicy } from "@/lib/claudecode/helperPolicies.js";
import { resolveExecutor } from "@/lib/claudecode/capabilities.js";
import { normalizeResponse } from "@/lib/claudecode/responseNormalizer.js";
import { saveRequestDetail } from "@/lib/db/repos/requestDetailsRepo.js";

// Re-use 9router's inference executor
// Note: In cc-extension worktree, this path resolves to main worktree's executor
async function executeUpstream(kind, body, provider = "anthropic") {
  const { default: { getExecutor } } = await import("open-sse/executors/index.js");
  const executor = getExecutor(provider);
  // Build URL + headers via executor
  const { getProviderConnections } = await import("@/lib/db/repos/connectionsRepo.js");
  const connections = await getProviderConnections({ provider });
  const conn = connections.find(c => c.isActive !== false);
  if (!conn) throw new Error(`No active connection for ${provider}`);

  const credentials = {
    apiKey: conn.apiKey,
    accessToken: conn.accessToken,
    refreshToken: conn.refreshToken,
    copilotToken: conn.copilotToken,
    projectId: conn.projectId,
    providerSpecificData: conn.providerSpecificData,
  };

  const { parseModel } = await import("open-sse/services/model.js");
  const { provider: prov, model } = parseModel(body.model);
  const url     = executor.buildUrl(model, body.stream !== false, 0, credentials);
  const headers = executor.buildHeaders(credentials, body.stream !== false);
  const reqBody = executor.transformRequest(model, body, body.stream !== false, credentials);

  const resp = await fetch(url, { method: "POST", headers, body: JSON.stringify(reqBody) });
  if (!resp.ok) throw new Error(`Upstream error: ${resp.status}`);
  return resp;
}

function mockResponse(policy, kind) {
  if (kind === "quota") {
    return {
      type: "message",
      id: `msg_${Date.now()}`,
      role: "assistant",
      content: [{ type: "text", text: "Quota check passed." }],
      stop_reason: "end_turn",
      usage: { input_tokens: 0, output_tokens: 0, total_tokens: 0 },
    };
  }
  if (kind === "prefix") {
    return {
      type: "message",
      id: `msg_${Date.now()}`,
      role: "assistant",
      content: [{ type: "text", text: "cd " }],
      stop_reason: "end_turn",
      usage: { input_tokens: 0, output_tokens: 2, total_tokens: 2 },
    };
  }
  if (kind === "models") {
    return {
      models: [
        { name: "claude-3-5-sonnet-latest", display_name: "Claude 3.5 Sonnet" },
        { name: "claude-3-5-haiku-latest",   display_name: "Claude 3.5 Haiku" },
        { name: "claude-3-opus-latest",      display_name: "Claude 3 Opus" },
      ],
    };
  }
  return null;
}

export async function POST(request) {
  const start = Date.now();
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const path = request.nextUrl.pathname;
  const { kind } = parseClaudeCodeRequest(body, path);

  // ── Fast-path: local response, no upstream ──
  if (isFastPath(kind)) {
    const policy = getPolicy(kind);
    const mock = mockResponse(policy, kind);
    if (mock) {
      const elapsed = Date.now() - start;
      // Save to observability (fire-and-forget)
      saveRequestDetail({
        provider: "claudecode",
        model: body.model || "fast-path",
        status: "success",
        latency: { totalMs: elapsed },
        request: { body, method: "POST", url: path },
        response: { body: mock },
      }).catch(() => {});
      return NextResponse.json(mock);
    }
  }

  // ── Full inference path ──
  const provider = "anthropic";
  try {
    const resp = await executeUpstream(kind, body, provider);
    const elapsed = Date.now() - start;
    const data = await resp.json();
    const normalized = normalizeResponse(data, kind, provider);

    saveRequestDetail({
      provider,
      model: body.model || provider,
      status: resp.ok ? "success" : "error",
      latency: { totalMs: elapsed },
      tokens: normalized.usage,
      request: { body, method: "POST", url: path },
      providerRequest: { body }, // TODO: capture real translated request
      providerResponse: { body: data },
      response: { body: normalized },
    }).catch(() => {});

    return NextResponse.json(normalized);
  } catch (err) {
    const elapsed = Date.now() - start;
    saveRequestDetail({
      provider,
      model: body.model || provider,
      status: "error",
      latency: { totalMs: elapsed },
      request: { body, method: "POST", url: path },
      response: { error: err.message },
    }).catch(() => {});
    return NextResponse.json({ error: err.message }, { status: 502 });
  }
}
