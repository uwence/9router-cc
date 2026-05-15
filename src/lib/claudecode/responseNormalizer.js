/**
 * Response Normalizer
 * Main entry point: routes response through appropriate shims
 */

import { applyTitleShim } from "./titleShim.js";
import { applyToolShim } from "./toolShim.js";
import { applyThinkingShim, ThinkingMode } from "./thinkingShim.js";
import { applyUsageShim } from "./usageShim.js";
import { applyStopReasonShim } from "./stopReasonShim.js";
import { getProviderProfile } from "./providerProfiles.js";

/**
 * Normalize provider response → Claude Code format
 * @param {Object} response - Provider response object
 * @param {string} kind - RequestKind
 * @param {string} provider - Provider name
 * @returns {Object} Claude Code normalized response
 */
export function normalizeResponse(response = {}, kind = "", provider = "") {
  const profile = getProviderProfile(provider);

  const content    = response.content    || response.choices?.[0]?.message?.content    || [];
  const stopReason = response.stop_reason || response.choices?.[0]?.finish_reason        || "end_turn";
  const usage      = response.usage       || response.usage                               || {};

  // Apply shims in order
  let blocks = Array.isArray(content) ? content : [{ type: "text", text: String(content) }];
  blocks      = applyThinkingShim(blocks, profile.thinkingMode === "pass" ? ThinkingMode.PASS : ThinkingMode.STRIP);
  blocks      = applyTitleShim(blocks, response.model || "");
  blocks      = applyToolShim(blocks, provider);

  return {
    type:        "message",
    id:          response.id       || `msg_${Date.now()}`,
    role:        "assistant",
    content:     blocks,
    stop_reason: applyStopReasonShim(stopReason, provider),
    stop_sequence: null,
    usage:       applyUsageShim(usage, provider),
    model:       response.model    || response.modelId || "",
    // Raw for debugging
    _raw: {
      provider,
      kind,
      original_stop_reason: stopReason,
      original_usage: usage,
    },
  };
}
