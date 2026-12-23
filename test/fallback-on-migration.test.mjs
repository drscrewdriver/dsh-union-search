// issue #8: legacy six-class fallbackOn configs must allow low-relevance once.
// Covers the pure migration semantics, the single shared class list, client/host
// wiring, and the apply-time settings persistence on all legacy settings surfaces.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), "us-fallback-on-"));
const profileDir = path.join(tmpHome, "profiles", "desktop");
fs.mkdirSync(path.join(profileDir, "node_modules", "dsh-browser-cdp"), { recursive: true });
fs.writeFileSync(path.join(profileDir, "cordis.patch.yml"), "- id: dsh-browser-cdp\n  disabled: false\n");
fs.writeFileSync(
  path.join(profileDir, "node_modules", "dsh-browser-cdp", "package.json"),
  JSON.stringify({ name: "dsh-browser-cdp", version: "1.21.5" }),
);
process.env.DSH_HOME = tmpHome;
process.env.DSH_PROFILE = "desktop";
process.env.DSH_PROFILE_DIR = profileDir;
process.env.DSH_UNION_SEARCH_REPORT_ANY = "1";
after(() => fs.rmSync(tmpHome, { recursive: true, force: true }));

const {
  apply,
  migrateFallbackOn,
  normalizeFallbackOn,
  FAILURE_CLASSES,
  DEFAULT_FALLBACK_ON,
} = await import("../lib/index.js");

const SIX = ["quota", "auth", "bot-wall", "transient", "invalid-response", "unknown"];
const SEVEN = ["quota", "auth", "bot-wall", "low-relevance", "transient", "invalid-response", "unknown"];
const NS = "web-search-free";

const set = (value) => [...value].sort();
const flush = () => new Promise((resolve) => setImmediate(resolve));

test("migrateFallbackOn: legacy six-item configs gain low-relevance once", () => {
  assert.deepEqual(set(migrateFallbackOn(SIX, undefined)), set(SEVEN));
  assert.deepEqual(set(migrateFallbackOn(SIX, 1)), set(SEVEN));
  assert.deepEqual(set(migrateFallbackOn(SIX, Number.NaN)), set(SEVEN));
  assert.deepEqual(migrateFallbackOn(SIX, 2), SIX, "v2 must respect an explicit opt-out");
  assert.deepEqual(migrateFallbackOn(SIX, 2.5), SIX);
});

test("migrateFallbackOn: empty lists, unknown ids, duplicates and non-arrays", () => {
  assert.deepEqual(migrateFallbackOn([], 1), ["low-relevance"]);
  assert.deepEqual(migrateFallbackOn([], undefined), ["low-relevance"]);
  assert.deepEqual(migrateFallbackOn([], 2), []);
  assert.deepEqual(migrateFallbackOn(["quota", "quota", "made-up"], 2), ["quota"]);
  assert.deepEqual(migrateFallbackOn(null, 2), SEVEN);
  assert.deepEqual(migrateFallbackOn("quota", 1), SEVEN);
  assert.deepEqual(normalizeFallbackOn(SIX), SIX, "normalize stays a pure filter");
  assert.deepEqual(normalizeFallbackOn(null), SEVEN);
  assert.deepEqual(normalizeFallbackOn(["quota", "quota", "nope"]), ["quota"]);
});

test("shared failure-class single source of truth", () => {
  assert.deepEqual(FAILURE_CLASSES, SEVEN);
  assert.deepEqual(DEFAULT_FALLBACK_ON, SEVEN);
  const shared = read("src/engines/failure-classes.ts");
  assert.match(shared, /FAILURE_CLASS_META\s*=\s*\[/);
  assert.match(shared, /\{\s*id:\s*"low-relevance",\s*labelKey:\s*"classLowRelevance"\s*\}/);
  assert.match(shared, /FALLBACK_ON_VERSION\s*=\s*2/);
  const route = read("src/engines/route.ts");
  assert.match(route, /export\s*\{[^}]*FAILURE_CLASSES[^}]*\}\s*from\s*"\.\/failure-classes"/s);
  assert.doesNotMatch(route, /export\s+const\s+FAILURE_CLASSES\s*=/);
  assert.doesNotMatch(route, /export\s+const\s+normalizeFallbackOn\s*=/);
});

test("client wiring: shared meta renders, load migrates, both saves persist the version", () => {
  const ui = read("src/client/ui.ts");
  assert.match(ui, /from\s+"\.\.\/engines\/failure-classes"/);
  assert.doesNotMatch(ui, /export\s+const\s+FAILURE_CLASSES\s*=/);
  assert.doesNotMatch(ui, /export\s+const\s+normalizeFallbackOn\s*=/);
  assert.match(ui, /useState\(\(\)\s*=>\s*FAILURE_CLASS_META\.map\(\(cls\)\s*=>\s*cls\.id\)\)/);
  assert.match(ui, /setFallbackOn\(migrateFallbackOn\(v\.fallbackOn,\s*v\.fallbackOnVersion\)\)/);
  assert.match(ui, /children:\s*FAILURE_CLASS_META\.map\(\(cls\)\s*=>/);
  assert.match(ui, /if\s*\(field === "fallbackOn"\)\s*\{[\s\S]*?path:\s*\[field\][\s\S]*?fallbackOnVersion[\s\S]*?FALLBACK_ON_VERSION/);
  assert.match(ui, /ops\.push\(\{\s*op:\s*"set",\s*path:\s*\["fallbackOn"\][\s\S]{0,220}?ops\.push\(\{\s*op:\s*"set",\s*path:\s*\["fallbackOnVersion"\],\s*value:\s*FALLBACK_ON_VERSION\s*\}\)/);
  const labels = ui.match(/classLowRelevance\s*:\s*"[^"]+"/g) || [];
  assert.equal(labels.length, 2, "zh and en dictionaries each need the new label");
  assert.ok(labels.some((line) => line.includes("低相关降级")), "zh label missing");
  assert.ok(labels.some((line) => line.includes("Low-relevance / degraded SERP")), "en label missing");
  const clientBundle = read("lib/client.js");
  assert.ok(clientBundle.includes("classLowRelevance"));
  assert.ok(clientBundle.includes("low-relevance"));
});

test("host wiring: runtime migration, serial legacy migration, export surface and artifacts", () => {
  const index = read("src/index.ts");
  assert.match(index, /new Set\(migrateFallbackOn\(cfg\.fallbackOn,\s*cfg\.fallbackOnVersion\)\)/);
  assert.match(index, /const migrateFallbackOnConfig = async \(settingsSvc\)/);
  assert.match(index, /version >= FALLBACK_ON_VERSION\) return/);
  assert.match(index, /void migrateLegacySettingsFile\(svc\)\s*\.then\(\(\) => migrateFallbackOnConfig\(svc\)\)/);
  assert.equal((index.match(/void migrateFallbackOnConfig\(svc\)\.catch\(/g) || []).length, 2, "installSection and register branches must both trigger migration");
  assert.equal(typeof migrateFallbackOn, "function");
  assert.deepEqual(FAILURE_CLASSES, SEVEN);
  assert.match(read("test/fixtures/exports-baseline.txt"), /^migrateFallbackOn$/m);
  assert.match(read("lib/index.js"), /new Set\(migrateFallbackOn\(cfg\.fallbackOn, cfg\.fallbackOnVersion\)\)/);
});

/**
 * Minimal apply harness adapted from browser-dep-watch.test.mjs: only the
 * settings injection is fired, and all global timers become inert tokens.
 */
function applyHarness({ mode, config, mutateError = null }) {
  const warns = [];
  const mutates = [];
  const services = {};
  const settings = {
    writable: true,
    describe() { return [{ ns: NS, revision: 1, values: {}, secrets: [] }]; },
    async mutate(ns, ops) {
      if (mutateError) throw mutateError;
      mutates.push({ ns, ops });
      return { revision: 2 };
    },
  };
  if (mode === "installSection") settings.installSection = () => {};
  if (mode === "register") settings.register = () => {};
  if (mode === "configure") settings.configure = () => () => {};
  services.settings = settings;
  const logger = { info() {}, debug() {}, error() {}, warn(m) { warns.push(String(m)); } };
  const ctx = {
    logger,
    fiber: {},
    web: {
      config: {},
      providers: [],
      listProviders() { return []; },
      registerSearchProvider() { return () => {}; },
      registerFetchProvider() { return () => {}; },
    },
    effect(run) { const d = run(); return typeof d === "function" ? d : () => {}; },
    on() { return () => {}; },
    once() { return () => {}; },
    get(name) { return services[name]; },
    reflect: { get: (name) => services[name] },
    bail() { return undefined; },
    inject(deps, callback) {
      if (Array.isArray(deps) && deps.length === 1 && deps[0] === "settings") {
        return callback(Object.assign({}, ctx, { settings }));
      }
      return undefined;
    },
  };
  const realSetTimeout = globalThis.setTimeout;
  const realClearTimeout = globalThis.clearTimeout;
  globalThis.setTimeout = () => ({ cleared: false });
  globalThis.clearTimeout = () => {};
  try {
    apply(ctx, config);
  } finally {
    globalThis.setTimeout = realSetTimeout;
    globalThis.clearTimeout = realClearTimeout;
  }
  return { warns, mutates };
}

const fallbackMutations = (mutates) =>
  mutates.filter(({ ops }) => ops.some((op) => op.path && (op.path[0] === "fallbackOn" || op.path[0] === "fallbackOnVersion")));

test("apply migrates legacy config on all legacy settings surfaces and sets version 2", async () => {
  for (const mode of ["installSection", "register", "configure"]) {
    const { mutates } = applyHarness({
      mode,
      config: { provider: "auto", browserTierEnabled: false, fallbackOn: [...SIX] },
    });
    await flush();
    const relevant = fallbackMutations(mutates);
    assert.equal(relevant.length, 1, `${mode}: expected exactly one fallback migration`);
    assert.equal(relevant[0].ns, NS);
    const byPath = new Map(relevant[0].ops.filter((op) => op.op === "set").map((op) => [op.path[0], op.value]));
    assert.deepEqual(set(byPath.get("fallbackOn")), set(SEVEN), `${mode}: fallbackOn must gain low-relevance`);
    assert.equal(byPath.get("fallbackOnVersion"), 2, `${mode}: version must be bumped to 2`);
  }
});

test("apply does not resurrect low-relevance when fallbackOnVersion is already 2", async () => {
  for (const mode of ["installSection", "register", "configure"]) {
    const { mutates } = applyHarness({
      mode,
      config: { provider: "auto", browserTierEnabled: false, fallbackOn: [...SIX], fallbackOnVersion: 2 },
    });
    await flush();
    assert.deepEqual(fallbackMutations(mutates), [], `${mode}: v2 opt-out must not be rewritten`);
  }
});

test("migration persistence failure warns without failing apply", async () => {
  for (const mode of ["installSection", "configure"]) {
    const { warns } = applyHarness({
      mode,
      config: { provider: "auto", browserTierEnabled: false, fallbackOn: [...SIX] },
      mutateError: new Error("read-only settings store"),
    });
    await flush();
    await flush();
    assert.ok(warns.some((line) => line.includes("migration skipped") && line.includes("read-only settings store")), `${mode}: expected a warning`);
  }
});

