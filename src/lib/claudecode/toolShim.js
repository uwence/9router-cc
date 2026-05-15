/**
 * Tool Shim
 * Normalizes tool_use content blocks for Claude Code compatibility
 */

export function applyToolShim(blocks = [], provider = "") {
  if (!Array.isArray(blocks)) return blocks;
  return blocks.map((block) => {
    // Claude Code expects tool_use blocks with name + input
    if (block.type === "tool_use") return normalizeToolUse(block);
    // Passthrough
    return block;
  });
}

function normalizeToolUse(block) {
  return {
    type: "tool_use",
    name: block.name || block.function?.name || "unknown",
    input: block.input || block.function?.arguments || {},
  };
}
