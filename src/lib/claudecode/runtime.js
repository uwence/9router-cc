/**
 * Claude Code Shim Layer - Runtime
 * Parses and classifies incoming Claude Code requests into RequestKind
 */

// ─── RequestKind ───────────────────────────────────────────────
export const RequestKind = {
  QUOTA:         "quota",
  PREFIX:        "prefix",
  SUGGESTION:    "suggestion",
  FILEPATH:      "filepath",
  COUNT_TOKENS:  "count_tokens",
  WARMUP:        "warmup",
  MESSAGE_CREATE:"message_create",
  MODELS:        "models",
};

/**
 * Parse raw Claude Code request body → RequestKind
 * @param {Object} body - Request body
 * @param {string} [path] - Request path for disambiguation
 * @returns {string} RequestKind
 */
export function parseClaudeCodeRequest(body = {}, path = "") {
  const kind = detectRequestKind(body, path);
  return { kind, body };
}

/**
 * @param {Object} body
 * @param {string} path
 * @returns {string}
 */
export function detectRequestKind(body = {}, path = "") {
  // Path-based disambiguation (authoritative)
  if (path.includes("/models"))       return RequestKind.MODELS;
  if (path.includes("/count_tokens")) return RequestKind.COUNT_TOKENS;
  if (path.includes("/warmup"))       return RequestKind.WARMUP;

  // Anthropic-specific signals
  const maxTokens = body.max_tokens;
  const stream    = body.stream;
  const purpose    = body.metadata?.purpose;

  if (maxTokens === 0 && stream === false)         return RequestKind.QUOTA;
  if (maxTokens === 1 && stream === true)           return RequestKind.PREFIX;
  if (purpose === "suggestion")                     return RequestKind.SUGGESTION;
  if (purpose === "filepath-detection")             return RequestKind.FILEPATH;

  // Fallback
  return RequestKind.MESSAGE_CREATE;
}

/**
 * Extract message count from body
 */
export function messageCount(body) {
  return Array.isArray(body.messages) ? body.messages.length : 0;
}

/**
 * Quick check if request is a fast-path (no upstream needed)
 */
export function isFastPath(kind) {
  return [RequestKind.QUOTA, RequestKind.PREFIX, RequestKind.SUGGESTION,
          RequestKind.FILEPATH, RequestKind.COUNT_TOKENS, RequestKind.WARMUP].includes(kind);
}
