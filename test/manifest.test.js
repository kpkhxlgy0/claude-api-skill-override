const assert = require("node:assert/strict");
const { readFileSync, statSync } = require("node:fs");
const { resolve } = require("node:path");
const test = require("node:test");

const root = resolve(__dirname, "..");
const manifest = JSON.parse(readFileSync(resolve(root, "manifest.json"), "utf8"));

test("declares the standalone Claude API Skill Override contract", () => {
  assert.equal(manifest.id, "com.kpk.claude-api-skill-override");
  assert.equal(manifest.name, "Claude API Skill Override");
  assert.equal(manifest.version, "0.1.0");
  assert.equal(manifest.githubRepo, "kpkhxlgy0/claude-api-skill-override");
  assert.equal(manifest.minRuntime, "0.2.5");
  assert.equal(manifest.scope, "both");
  assert.equal(manifest.main, "index.js");
  assert.deepEqual(manifest.permissions, ["ipc", "settings", "claude-code-settings"]);
  assert.deepEqual(manifest.claudeCodeSettings, {
    paths: ["skillOverrides.claude-api"],
  });
  assert.equal(manifest.startupEnvironment, undefined);
  assert.equal(manifest.iconUrl, "./icon.png");
  const iconPath = resolve(root, manifest.iconUrl);
  const icon = readFileSync(iconPath);
  assert.equal(icon.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(icon.readUInt32BE(16), 1024);
  assert.equal(icon.readUInt32BE(20), 1024);
  assert.ok(statSync(iconPath).size <= 1_048_576);
});
