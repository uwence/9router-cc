/**
 * Thinking Shim
 * Handles thinking block /redact-thought block conversion
 */

export const ThinkingMode = {
  STRIP:     "strip",     // Remove thinking blocks entirely
  CONVERT:   "convert",   // Convert to Claude Code format
  PASS:      "pass",      // Pass through as-is
};

/**
 * Apply thinking shim based on provider capability
 */
export function applyThinkingShim(blocks = [], mode = ThinkingMode.STRIP) {
  if (!Array.isArray(blocks)) return blocks;
  if (mode === ThinkingMode.PASS) return blocks;
  return blocks.map((block) => {
    if (block.type === "thinking" || block.type === "redacted_thought") {
      return mode === ThinkingMode.CONVERT
        ? { type: "text", text: `[thinking: ${block.thinking || block.text || ""}]` }
        : null; // strip
    }
    return block;
  }).filter(Boolean);
}
