import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { validateCompatibility } from "./validate-claudeplusplus.mjs";

const scriptRoot = dirname(fileURLToPath(import.meta.url));
const tweakRoot = resolve(scriptRoot, "../..");
const manifest = JSON.parse(readFileSync(resolve(tweakRoot, "manifest.json"), "utf8"));
const source = readFileSync(resolve(tweakRoot, "index.js"), "utf8");

const SETTING_PATH = "skillOverrides.claude-api";

 test("validates Renderer settings and revocable Main settings access through Claude++", async () => {
  const result = await validateCompatibility({
    manifest,
    source,
    tweakEntry: resolve(tweakRoot, "index.js"),
    host: hostAdapter(),
  });

  assert.deepEqual(result, { runtimeVersion: "0.2.5", tweakVersion: "0.1.0" });
});

test("rejects a manifest refused by the Claude++ SDK", async () => {
  await assert.rejects(
    () => validateCompatibility({
      manifest,
      source,
      tweakEntry: resolve(tweakRoot, "index.js"),
      host: hostAdapter({
        validateTweakManifest: () => ({
          ok: false,
          errors: [{ path: "claudeCodeSettings.paths", message: "invalid" }],
          warnings: [],
        }),
      }),
    }),
    /claudeCodeSettings\.paths: invalid/,
  );
});

test("rejects a Claude++ runtime below the manifest minimum", async () => {
  await assert.rejects(
    () => validateCompatibility({
      manifest,
      source,
      tweakEntry: resolve(tweakRoot, "index.js"),
      host: hostAdapter({ runtimeVersion: "0.2.4" }),
    }),
    /requires Claude\+\+ 0\.2\.5/i,
  );
});

function hostAdapter(overrides = {}) {
  return {
    runtimeVersion: "0.2.5",
    validateTweakManifest: () => ({ ok: true, errors: [], warnings: [] }),
    evaluateRendererTweak(value, filename) {
      const module = { exports: {} };
      const factory = new Function(
        "module",
        "exports",
        "console",
        "require",
        `${value}\n//# sourceURL=${filename}`,
      );
      factory(module, module.exports, console, undefined);
      return module.exports;
    },
    createStartupEnvironmentService() {
      return {
        createApiLease() {
          return {
            api: {},
            dispose() {},
          };
        },
      };
    },
    createClaudeCodeSettingsService() {
      return {
        createApiLease(leaseManifest) {
          assert.deepEqual(leaseManifest.claudeCodeSettings?.paths, [SETTING_PATH]);
          let disposed = false;
          const guard = () => {
            if (disposed) throw new Error("Claude Code settings API lease is disposed");
          };
          return {
            api: {
              read(path) {
                guard();
                assert.equal(path, SETTING_PATH);
                return { exists: false, revision: "missing:v1" };
              },
              write() {
                guard();
                throw new Error("compatibility fixture must not write settings");
              },
              remove() {
                guard();
                throw new Error("compatibility fixture must not remove settings");
              },
            },
            dispose() {
              disposed = true;
            },
          };
        },
      };
    },
    createMainTweakApiLease(options) {
      const channels = new Set();
      const settings = options.claudeCodeSettings.createApiLease(options.manifest);
      return {
        api: {
          manifest: options.manifest,
          process: "main",
          storage: { get: (_key, fallback) => fallback, set() {}, delete() {}, all: () => ({}) },
          log: options.log,
          fs: {
            dataDir: "<test>",
            read: async () => "",
            write: async () => {},
            exists: async () => false,
          },
          ipc: {
            on: () => () => {},
            send() {},
            invoke: async () => { throw new Error("main cannot invoke renderer"); },
            handle(channel, handler) {
              const namespaced = `claudepp:${options.manifest.id}:${channel}`;
              options.ipc.handle(namespaced, handler);
              channels.add(namespaced);
            },
          },
          claudeCodeSettings: settings.api,
        },
        async dispose() {
          settings.dispose();
          for (const channel of channels) options.ipc.removeHandler(channel);
          channels.clear();
        },
      };
    },
    loadMainTweak: (entry) => createRequire(import.meta.url)(entry),
    ...overrides,
  };
}
