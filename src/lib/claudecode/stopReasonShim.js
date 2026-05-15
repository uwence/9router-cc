/**
 * Stop Reason Shim
 * Normalizes stop_reason across providers → Claude Code format
 */

export const STOP_REASON_MAP = {
  // Anthropic → Claude Code
  end_turn:  "end_turn",
  max_tokens:"max_tokens",
  stop_sequence: "stop_sequence",
  // OpenAI → Claude Code
  stop:     "end_turn",
  length:   "max_tokens",
  // Gemini → Claude Code
  MAX_TOKENS: "max_tokens",
  STOP_REASON_UNSPECIFIED: "end_turn",
};

export function applyStopReasonShim(reason = "", provider = "") {
  if (!reason) return "end_turn";
  const mapped = STOP_REASON_MAP[reason];
  return mapped || reason;
}
