/**
 * Title Shim
 * Three-mode title tag handling: native → wrap → fallback
 */

export function looksLikeTitle(text = "") {
  if (!text || typeof text !== "string") return false;
  const trimmed = text.trim();
  if (/^(can't|cannot|unable|don't|do not|i can't|i cannot)/i.test(trimmed)) return false;
  if (trimmed.length > 80) return false;
  if (trimmed.split(/[.!?]/).filter(Boolean).length > 1) return false;
  if (/^(cd |ls |git |npm |pip |curl |mkdir |rm |cat |echo |touch |mv )/i.test(trimmed)) return true;
  if (/[\/\\]/.test(trimmed) && trimmed.length < 60) return true;
  if (/^[\w\-. ]+\.(js|ts|py|md|json|yml|yaml|sh|html|css)$/i.test(trimmed)) return true;
  if (trimmed.length > 2 && trimmed.length < 30 && !/\s{2,}/.test(trimmed)) return true;
  return false;
}

export function applyTitleShim(blocks = [], model = "") {
  if (!Array.isArray(blocks)) return blocks;
  return blocks.map((block) => {
    if (block.type === "title" || block.name === "title") return block;
    if (block.type === "text" && !looksLikeTitle(block.text)) return block;
    return wrapInTitle(block);
  });
}

export function wrapInTitle(block) {
  if (block.type === "text") {
    return { type: "title", name: "title", title: block.text };
  }
  return block;
}
