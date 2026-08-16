const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const tweak = require("../index.js");

const MISSING = "missing:v1";
const HASH_A = `sha256:${"a".repeat(64)}`;
const HASH_B = `sha256:${"b".repeat(64)}`;

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  const calls = { set: [], delete: [] };
  return {
    calls,
    get(key, fallback) {
      return data.has(key) ? clone(data.get(key)) : fallback;
    },
    set(key, value) {
      calls.set.push({ key, value: clone(value) });
      data.set(key, clone(value));
    },
    delete(key) {
      calls.delete.push(key);
      data.delete(key);
    },
    value(key) {
      return clone(data.get(key));
    },
  };
}

function createIpc() {
  const handlers = new Map();
  return {
    handlers,
    handle(channel, handler) {
      assert.equal(handlers.has(channel), false, `duplicate handler: ${channel}`);
      handlers.set(channel, handler);
    },
  };
}

function createSettings(initial, overrides = {}) {
  let snapshot = clone(initial);
  const calls = { read: [], write: [], remove: [] };
  return {
    calls,
    read(path) {
      calls.read.push(path);
      return clone(snapshot);
    },
    write(path, value, revision) {
      calls.write.push({ path, value: clone(value), revision });
      if (overrides.write) return overrides.write({ path, value, revision, snapshot: clone(snapshot) });
      snapshot = { exists: true, value: clone(value), revision: HASH_B };
      return clone(snapshot);
    },
    remove(path, revision) {
      calls.remove.push({ path, revision });
      if (overrides.remove) return overrides.remove({ path, revision, snapshot: clone(snapshot) });
      snapshot = { exists: false, revision: HASH_B };
      return clone(snapshot);
    },
  };
}

function startMain({ snapshot, storageInitial, settingsOverrides } = {}) {
  const ipc = createIpc();
  const storage = createStorage(storageInitial);
  const settings = createSettings(snapshot || { exists: false, revision: MISSING }, settingsOverrides);
  tweak.start({
    process: "main",
    ipc,
    storage,
    claudeCodeSettings: settings,
  });
  return { ipc, storage, settings };
}

function management(original, phase = "active") {
  return {
    version: 1,
    phase,
    original,
  };
}

afterEach(() => {
  tweak.stop();
});

test("Main startup and state loading never mutate Claude Code settings", () => {
  const context = startMain();
  assert.deepEqual([...context.ipc.handlers.keys()], [
    "get-state",
    "save-settings",
    "forget-management",
  ]);
  assert.equal(context.settings.calls.read.length, 0);
  assert.equal(context.settings.calls.write.length, 0);
  assert.equal(context.settings.calls.remove.length, 0);
  assert.equal(context.storage.calls.set.length, 0);
  assert.equal(context.storage.calls.delete.length, 0);

  const state = context.ipc.handlers.get("get-state")();
  assert.deepEqual(state, {
    settings: { enabled: false },
    current: { exists: false, revision: MISSING },
    management: null,
    effectiveDisabled: false,
    drift: false,
  });
  assert.deepEqual(context.settings.calls.read, ["skillOverrides.claude-api"]);
  assert.equal(context.settings.calls.write.length, 0);
  assert.equal(context.settings.calls.remove.length, 0);
});

test("explicit enable saves a pending recovery point before writing off", () => {
  const context = startMain();
  const state = context.ipc.handlers.get("save-settings")({ enabled: true, revision: MISSING });

  assert.deepEqual(context.settings.calls.write, [{
    path: "skillOverrides.claude-api",
    value: "off",
    revision: MISSING,
  }]);
  assert.deepEqual(context.storage.calls.set.map((call) => call.value.phase), ["pending", "active"]);
  assert.deepEqual(context.storage.calls.set[0].value.original, { exists: false });
  assert.equal(state.settings.enabled, true);
  assert.equal(state.management.phase, "active");
  assert.equal(state.effectiveDisabled, true);
  assert.equal(state.drift, false);
});

test("a settings write failure retains the pending recovery point", () => {
  const context = startMain({
    snapshot: { exists: true, value: "name-only", revision: HASH_A },
    settingsOverrides: {
      write() {
        throw new Error("simulated write failure");
      },
    },
  });

  assert.throws(
    () => context.ipc.handlers.get("save-settings")({ enabled: true, revision: HASH_A }),
    /simulated write failure/,
  );
  assert.deepEqual(context.storage.value("management-state-v1"), management({
    exists: true,
    value: "name-only",
  }, "pending"));
  assert.deepEqual(context.storage.calls.set.map((call) => call.value.phase), ["pending"]);
});

test("explicit disable restores an existing original value", () => {
  const context = startMain({
    snapshot: { exists: true, value: "off", revision: HASH_A },
    storageInitial: {
      "management-state-v1": management({ exists: true, value: "user-invocable-only" }),
    },
  });

  const state = context.ipc.handlers.get("save-settings")({ enabled: false, revision: HASH_A });
  assert.deepEqual(context.settings.calls.write, [{
    path: "skillOverrides.claude-api",
    value: "user-invocable-only",
    revision: HASH_A,
  }]);
  assert.equal(context.settings.calls.remove.length, 0);
  assert.deepEqual(context.storage.calls.delete, ["management-state-v1"]);
  assert.equal(state.settings.enabled, false);
  assert.equal(state.management, null);
  assert.equal(state.current.value, "user-invocable-only");
});

test("explicit disable removes a leaf that was originally absent", () => {
  const context = startMain({
    snapshot: { exists: true, value: "off", revision: HASH_A },
    storageInitial: {
      "management-state-v1": management({ exists: false }),
    },
  });

  const state = context.ipc.handlers.get("save-settings")({ enabled: false, revision: HASH_A });
  assert.deepEqual(context.settings.calls.remove, [{
    path: "skillOverrides.claude-api",
    revision: HASH_A,
  }]);
  assert.equal(context.settings.calls.write.length, 0);
  assert.equal(state.current.exists, false);
  assert.equal(state.settings.enabled, false);
});

test("restoring an already-restored original only clears management metadata", () => {
  const context = startMain({
    snapshot: { exists: true, value: "on", revision: HASH_A },
    storageInitial: {
      "management-state-v1": management({ exists: true, value: "on" }),
    },
  });

  const state = context.ipc.handlers.get("save-settings")({ enabled: false, revision: HASH_A });
  assert.equal(context.settings.calls.write.length, 0);
  assert.equal(context.settings.calls.remove.length, 0);
  assert.deepEqual(context.storage.calls.delete, ["management-state-v1"]);
  assert.equal(state.settings.enabled, false);
});

test("external drift blocks restoration until management is explicitly forgotten", () => {
  const context = startMain({
    snapshot: { exists: true, value: "name-only", revision: HASH_A },
    storageInitial: {
      "management-state-v1": management({ exists: false }),
    },
  });

  const loaded = context.ipc.handlers.get("get-state")();
  assert.equal(loaded.drift, true);
  assert.throws(
    () => context.ipc.handlers.get("save-settings")({ enabled: false, revision: HASH_A }),
    /外部修改/,
  );
  assert.equal(context.settings.calls.write.length, 0);
  assert.equal(context.settings.calls.remove.length, 0);
  assert.ok(context.storage.value("management-state-v1"));

  const forgotten = context.ipc.handlers.get("forget-management")();
  assert.equal(forgotten.settings.enabled, false);
  assert.equal(forgotten.current.value, "name-only");
  assert.equal(context.settings.calls.write.length, 0);
  assert.equal(context.settings.calls.remove.length, 0);
  assert.deepEqual(context.storage.calls.delete, ["management-state-v1"]);
});

test("stale revisions are rejected before recovery metadata or settings change", () => {
  const context = startMain({
    snapshot: { exists: false, revision: MISSING },
  });

  assert.throws(
    () => context.ipc.handlers.get("save-settings")({ enabled: true, revision: HASH_A }),
    /其他进程修改/,
  );
  assert.equal(context.storage.calls.set.length, 0);
  assert.equal(context.settings.calls.write.length, 0);
});

test("IPC validation accepts only Claude++ revision token shapes", () => {
  const context = startMain();
  for (const input of [
    null,
    {},
    { enabled: "yes", revision: MISSING },
    { enabled: true, revision: "" },
    { enabled: true, revision: "revision-1" },
    { enabled: true, revision: `sha256:${"A".repeat(64)}` },
  ]) {
    assert.throws(
      () => context.ipc.handlers.get("save-settings")(input),
      /settings are invalid/,
    );
  }
  assert.equal(context.settings.calls.read.length, 0);
  assert.equal(context.settings.calls.write.length, 0);
  assert.equal(context.storage.calls.set.length, 0);
});

test("Main start fails closed without the focused settings capability", () => {
  const ipc = createIpc();
  assert.throws(
    () => tweak.start({ process: "main", ipc, storage: createStorage() }),
    /0\.2\.5 or newer/,
  );
  assert.equal(ipc.handlers.size, 0);
});

test("retained Main handlers fail after lifecycle stop", () => {
  const context = startMain();
  const getState = context.ipc.handlers.get("get-state");
  tweak.stop();
  assert.throws(() => getState(), /lifecycle is inactive/);
});

test("Renderer registers one page and disposes every listener", async () => {
  const fixture = rendererFixture();
  const lifecycle = tweak.__test.startRenderer(fixture.api, { documentApi: fixture.document });
  assert.equal(fixture.registered.id, "claude-api-skill-override");
  assert.equal(fixture.registered.title, "Claude API Skill Override");
  assert.match(fixture.registered.iconSvg, /<svg[^>]*width="20"[^>]*height="20"/);

  const disposeRender = fixture.registered.render(fixture.root);
  await fixture.flush();
  disposeRender();
  lifecycle.stop();

  assert.equal(fixture.unregisterCount(), 1);
  assert.equal(fixture.document.activeListenerCount(), 0);
});

test("Renderer settings page embeds the 128px Tweak icon for sidebar navigation", () => {
  const fixture = rendererFixture();
  const lifecycle = tweak.__test.startRenderer(fixture.api, { documentApi: fixture.document });

  assert.match(fixture.registered.iconSvg, /<svg[^>]*width="20"[^>]*height="20"/);
  assert.doesNotMatch(fixture.registered.iconSvg, /currentColor/);
  const embedded = fixture.registered.iconSvg.match(/href="data:image\/png;base64,([^"]+)"/);
  assert.ok(embedded);
  const icon = Buffer.from(embedded[1], "base64");
  assert.equal(icon.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
  assert.equal(icon.readUInt32BE(16), 128);
  assert.equal(icon.readUInt32BE(20), 128);

  lifecycle.stop();
});

test("Renderer first load warns about shared scope without saving", async () => {
  const fixture = rendererFixture();
  const page = tweak.__test.createSettingsPage(fixture.api, { documentApi: fixture.document });
  const dispose = page.render(fixture.root);
  await fixture.flush();

  assert.equal(fixture.get("enabled").checked, false);
  assert.match(fixture.get("scope-warning").textContent, /Desktop 与终端 Claude Code/);
  assert.match(fixture.get("scope-warning").textContent, /不是 Desktop 专用覆盖/);
  assert.match(fixture.root.textContent, /插件提供的 skills 不受影响/);
  assert.match(fixture.root.textContent, /新会话一定会读取/);
  assert.match(fixture.get("current-status").textContent, /未设置.*未被 off 禁用/);
  assert.equal(fixture.calls.filter((call) => call[0] === "save-settings").length, 0);
  assert.equal(fixture.calls.filter((call) => call[0] === "forget-management").length, 0);
  dispose();
});

test("Renderer saves only after an explicit click and carries the loaded revision", async () => {
  const fixture = rendererFixture({
    onSave(input) {
      return {
        settings: { enabled: true },
        current: { exists: true, value: "off", revision: HASH_A },
        management: management({ exists: false }),
        effectiveDisabled: true,
        drift: false,
      };
    },
  });
  const page = tweak.__test.createSettingsPage(fixture.api, { documentApi: fixture.document });
  const dispose = page.render(fixture.root);
  await fixture.flush();
  fixture.get("enabled").checked = true;

  await fixture.get("save").dispatch("click");

  assert.deepEqual(fixture.calls.find((call) => call[0] === "save-settings"), [
    "save-settings",
    { enabled: true, revision: MISSING },
  ]);
  assert.equal(fixture.get("enabled").checked, true);
  assert.match(fixture.get("message").textContent, /claude-api = off/);
  dispose();
});

test("Renderer restore action requests the saved original value", async () => {
  const fixture = rendererFixture({
    initial: {
      settings: { enabled: true },
      current: { exists: true, value: "off", revision: HASH_A },
      management: management({ exists: true, value: "on" }),
      effectiveDisabled: true,
      drift: false,
    },
    onSave() {
      return {
        settings: { enabled: false },
        current: { exists: true, value: "on", revision: HASH_B },
        management: null,
        effectiveDisabled: false,
        drift: false,
      };
    },
  });
  const page = tweak.__test.createSettingsPage(fixture.api, { documentApi: fixture.document });
  const dispose = page.render(fixture.root);
  await fixture.flush();

  await fixture.get("restore").dispatch("click");

  assert.deepEqual(fixture.calls.find((call) => call[0] === "save-settings"), [
    "save-settings",
    { enabled: false, revision: HASH_A },
  ]);
  assert.equal(fixture.get("enabled").checked, false);
  assert.match(fixture.get("message").textContent, /恢复接管前的值/);
  dispose();
});

test("Renderer exposes forget-management only for external drift", async () => {
  const drifted = {
    settings: { enabled: true },
    current: { exists: true, value: "name-only", revision: HASH_A },
    management: management({ exists: false }),
    effectiveDisabled: false,
    drift: true,
  };
  const fixture = rendererFixture({
    initial: drifted,
    onForget() {
      return {
        settings: { enabled: false },
        current: drifted.current,
        management: null,
        effectiveDisabled: false,
        drift: false,
      };
    },
  });
  const page = tweak.__test.createSettingsPage(fixture.api, { documentApi: fixture.document });
  const dispose = page.render(fixture.root);
  await fixture.flush();

  assert.equal(fixture.get("forget").hidden, false);
  assert.match(fixture.get("management-status").textContent, /外部改动/);
  await fixture.get("forget").dispatch("click");
  assert.equal(fixture.calls.filter((call) => call[0] === "forget-management").length, 1);
  assert.equal(fixture.get("forget").hidden, true);
  assert.match(fixture.get("message").textContent, /当前 Claude Code 设置未被修改/);
  dispose();
});

test("Renderer reloads a conflict while preserving the failure message", async () => {
  const fixture = rendererFixture({
    fail: { "save-settings": new Error("revision conflict") },
  });
  const page = tweak.__test.createSettingsPage(fixture.api, { documentApi: fixture.document });
  const dispose = page.render(fixture.root);
  await fixture.flush();
  fixture.get("enabled").checked = true;

  await fixture.get("save").dispatch("click");

  assert.equal(fixture.calls.filter((call) => call[0] === "get-state").length, 2);
  assert.match(fixture.get("message").textContent, /保存失败：revision conflict.*已重新加载/);
  dispose();
});

test("Renderer cleanup prevents a late load from mutating removed UI", async () => {
  let resolveLoad;
  const load = new Promise((resolve) => { resolveLoad = resolve; });
  const fixture = rendererFixture({ load });
  const page = tweak.__test.createSettingsPage(fixture.api, { documentApi: fixture.document });
  const dispose = page.render(fixture.root);
  assert.equal(fixture.get("message").textContent, "正在加载设置…");

  dispose();
  resolveLoad(fixture.initial);
  await fixture.flush();

  assert.equal(fixture.get("message").textContent, "正在加载设置…");
  assert.equal(fixture.document.activeListenerCount(), 0);
});

function rendererFixture(options = {}) {
  const document = new FakeDocument();
  const root = document.createElement("div");
  const calls = [];
  const initial = options.initial || {
    settings: { enabled: false },
    current: { exists: false, revision: MISSING },
    management: null,
    effectiveDisabled: false,
    drift: false,
  };
  let registered;
  let unregisters = 0;
  const api = {
    process: "renderer",
    settings: {
      registerPage(page) {
        registered = page;
        return { unregister: () => { unregisters += 1; } };
      },
    },
    ipc: {
      async invoke(channel, ...args) {
        calls.push([channel, ...args]);
        if (options.fail?.[channel]) throw options.fail[channel];
        if (channel === "get-state") return options.load || initial;
        if (channel === "save-settings") {
          return options.onSave ? options.onSave(args[0]) : initial;
        }
        if (channel === "forget-management") {
          return options.onForget ? options.onForget() : initial;
        }
        throw new Error(`Unexpected channel: ${channel}`);
      },
    },
  };
  return {
    api,
    document,
    root,
    calls,
    initial,
    get registered() { return registered; },
    unregisterCount: () => unregisters,
    get(testId) {
      const element = root.querySelector(`[data-testid="${testId}"]`);
      assert.ok(element, `missing ${testId}`);
      return element;
    },
    async flush() {
      await new Promise((resolve) => setImmediate(resolve));
      await new Promise((resolve) => setImmediate(resolve));
    },
  };
}

class FakeDocument {
  constructor() {
    this.elements = [];
  }

  createElement(tagName) {
    const element = new FakeElement(this, tagName);
    this.elements.push(element);
    return element;
  }

  activeListenerCount() {
    return this.elements.reduce((count, element) => count + element.listenerCount(), 0);
  }
}

class FakeElement {
  constructor(document, tagName) {
    this.ownerDocument = document;
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.dataset = {};
    this.listeners = new Map();
    this._textContent = "";
    this.value = "";
    this.checked = false;
    this.hidden = false;
    this.disabled = false;
    this.className = "";
  }

  append(...children) {
    this.children.push(...children);
  }

  set innerHTML(_value) {
    this.children = [];
    this._textContent = "";
  }

  get textContent() {
    return this._textContent + this.children.map((child) => child.textContent).join("");
  }

  set textContent(value) {
    this._textContent = String(value || "");
  }

  addEventListener(type, listener) {
    const listeners = this.listeners.get(type) || new Set();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener);
  }

  async dispatch(type) {
    for (const listener of this.listeners.get(type) || []) {
      await listener({ currentTarget: this, target: this, preventDefault() {} });
    }
  }

  listenerCount() {
    return [...this.listeners.values()].reduce((count, listeners) => count + listeners.size, 0);
  }

  querySelector(selector) {
    const match = /^\[data-testid="([^"]+)"\]$/.exec(selector);
    if (match && this.dataset.testid === match[1]) return this;
    for (const child of this.children) {
      const found = child.querySelector?.(selector);
      if (found) return found;
    }
    return null;
  }
}
