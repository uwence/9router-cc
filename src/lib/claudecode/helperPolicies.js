/**
 * Helper Policies
 * Timeout, tool-access, onFailure strategy per RequestKind
 */

export const HELPER_POLICIES = {
  quota: {
    timeout:   2000,
    allowTools: false,
    onFailure: "mock",
    mockResponse: "Quota check passed.",
    stream: false,
  },
  prefix: {
    timeout:   3000,
    allowTools: false,
    onFailure: "mock",
    mockResponse: "cd ",
    stream: true,
  },
  suggestion: {
    timeout:   5000,
    allowTools: false,
    onFailure: "empty",
    stream: true,
  },
  filepath: {
    timeout:   5000,
    allowTools: false,
    onFailure: "local",
    stream: false,
  },
  count_tokens: {
    timeout:   3000,
    allowTools: false,
    onFailure: "local",
    stream: false,
  },
  warmup: {
    timeout:   8000,
    allowTools: false,
    onFailure: "skip",
    stream: false,
  },
  message_create: {
    timeout:   null,   // Use provider default
    allowTools: true,
    onFailure: "error",
    stream: true,
  },
  models: {
    timeout:   2000,
    allowTools: false,
    onFailure: "mock",
    stream: false,
  },
};

/**
 * Get policy for a RequestKind
 */
export function getPolicy(kind) {
  return HELPER_POLICIES[kind] || HELPER_POLICIES.message_create;
}
