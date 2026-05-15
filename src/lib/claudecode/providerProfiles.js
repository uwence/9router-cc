/**
 * Provider Profiles
 * Per-provider capability overrides for Claude Code shim layer
 */

export const PROVIDER_PROFILES = {
  anthropic: {
    stopReason: "native",      // Already Claude Code native
    thinkingMode: "pass",      // Let thinking through
    titleMode: "native",
    tokenCalibration: { input_factor: 1.0, output_factor: 1.0 },
  },
  "openai": {
    stopReason: "map",
    thinkingMode: "strip",
    titleMode: "wrap",
    tokenCalibration: { input_factor: 1.0, output_factor: 1.0 },
  },
  "gemini-cli": {
    stopReason: "map",
    thinkingMode: "strip",
    titleMode: "wrap",
    tokenCalibration: { input_factor: 1.1, output_factor: 1.0 }, // Gemini counts differently
  },
  "github": {
    stopReason: "map",
    thinkingMode: "strip",
    titleMode: "wrap",
    tokenCalibration: { input_factor: 1.0, output_factor: 1.0 },
  },
};

/**
 * Get profile for a provider
 */
export function getProviderProfile(provider = "") {
  const key = provider.toLowerCase().replace(/-/g, "_");
  return PROVIDER_PROFILES[key] || PROVIDER_PROFILES.anthropic;
}
