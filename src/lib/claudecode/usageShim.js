/**
 * Usage Shim
 * Normalizes token usage across providers
 */

export function applyUsageShim(usage = {}, provider = "") {
  if (!usage) return { input_tokens: 0, output_tokens: 0, total_tokens: 0 };

  // Claude Code format (Anthropic-style)
  return {
    input_tokens:  usage.prompt_tokens || usage.input_tokens  || 0,
    output_tokens: usage.completion_tokens || usage.output_tokens || 0,
    total_tokens:  usage.total_tokens || 0,
  };
}
