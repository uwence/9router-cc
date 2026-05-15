/**
 * Capability Registry
 * Maps RequestKind → Executor / capability profile
 */

export const Capability = {
  PROMPT:     "prompt",     // Full LLM inference
  TOOL_USE:   "tool_use",   // LLM + tool execution
  FAST_LOCAL: "fast_local", // No upstream (local mock / fast heuristics)
};

// Default: full prompt + tools
export const DEFAULT_CAPABILITY = Capability.TOOL_USE;

// Map RequestKind → capability required
export const CAPABILITY_MAP = {
  quota:         Capability.FAST_LOCAL,
  prefix:        Capability.FAST_LOCAL,
  suggestion:    Capability.FAST_LOCAL,
  filepath:      Capability.FAST_LOCAL,
  count_tokens:  Capability.FAST_LOCAL,
  warmup:        Capability.FAST_LOCAL,
  message_create:Capability.TOOL_USE,
  models:        Capability.FAST_LOCAL,
};

/**
 * Resolve executor name for a given RequestKind
 */
export function resolveExecutor(kind, provider = "anthropic") {
  const cap = CAPABILITY_MAP[kind] || DEFAULT_CAPABILITY;
  if (cap === Capability.FAST_LOCAL) return null;
  return provider; // e.g. "anthropic", "openai", "gemini-cli"
}
