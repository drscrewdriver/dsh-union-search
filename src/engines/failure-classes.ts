// Single source of truth for fallback-trigger failure classes.
// Shared by the host route and the client settings bundle: keep this module free
// of engine/runtime imports so the client can consume it directly.

export const FAILURE_CLASS_META = [
  { id: "quota", labelKey: "classQuota" },
  { id: "auth", labelKey: "classAuth" },
  { id: "bot-wall", labelKey: "classBotWall" },
  { id: "low-relevance", labelKey: "classLowRelevance" },
  { id: "transient", labelKey: "classTransient" },
  { id: "invalid-response", labelKey: "classInvalidResponse" },
  { id: "unknown", labelKey: "classUnknown" },
];

export const FAILURE_CLASSES = FAILURE_CLASS_META.map((cls) => cls.id);
export const DEFAULT_FALLBACK_ON = [...FAILURE_CLASSES];

// 1 = legacy six-class config (written before low-relevance existed);
// 2 = seven-class config, where an unchecked low-relevance is a user choice.
export const FALLBACK_ON_VERSION = 2;

export const normalizeFallbackOn = (value: unknown): string[] => {
  if (!Array.isArray(value)) return [...DEFAULT_FALLBACK_ON];
  return [...new Set(value.filter((id): id is string => typeof id === "string" && FAILURE_CLASSES.includes(id)))];
};

export const migrateFallbackOn = (value: unknown, version: unknown): string[] => {
  if (!Array.isArray(value)) return [...DEFAULT_FALLBACK_ON];
  const normalized = normalizeFallbackOn(value);
  const ver = typeof version === "number" && Number.isFinite(version) ? version : 1;
  if (ver < FALLBACK_ON_VERSION) return normalizeFallbackOn([...normalized, "low-relevance"]);
  return normalized;
};
