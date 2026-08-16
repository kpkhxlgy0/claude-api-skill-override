const SETTING_PATH = "skillOverrides.claude-api";
const OVERRIDE_VALUE = "off";
const MANAGEMENT_KEY = "management-state-v1";
const MANAGEMENT_VERSION = 1;
const REVISION_PATTERN = /^(?:missing:v1|sha256:[0-9a-f]{64})$/;
const TWEAK_ICON_DATA_URL = "data:image/png;base64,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";

let activeMainApi = null;
let activeProcess = null;
let rendererLifecycle = null;

function requireActiveMainApi() {
  if (!activeMainApi) throw new Error("Claude API Skill Override Main lifecycle is inactive.");
  return activeMainApi;
}

function requireClaudeCodeSettings(api) {
  if (!api.claudeCodeSettings) {
    throw new Error("Claude API Skill Override requires Claude++ 0.2.5 or newer.");
  }
  return api.claudeCodeSettings;
}

function readManagement(storage) {
  const value = storage.get(MANAGEMENT_KEY, null);
  if (!value || value.version !== MANAGEMENT_VERSION) return null;
  if (value.phase !== "pending" && value.phase !== "active") return null;
  if (!value.original || typeof value.original.exists !== "boolean") return null;
  if (value.original.exists && !("value" in value.original)) return null;
  return value;
}

function writeManagement(storage, management) {
  storage.set(MANAGEMENT_KEY, management);
}

function clearManagement(storage) {
  storage.delete(MANAGEMENT_KEY);
}

function valuesEqual(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function snapshotMatchesOriginal(snapshot, original) {
  if (snapshot.exists !== original.exists) return false;
  return !snapshot.exists || valuesEqual(snapshot.value, original.value);
}

function currentIsOverride(snapshot) {
  return snapshot.exists && snapshot.value === OVERRIDE_VALUE;
}

function toViewState(snapshot, management) {
  const drift = Boolean(
    management && !currentIsOverride(snapshot) && !snapshotMatchesOriginal(snapshot, management.original),
  );
  return {
    settings: { enabled: Boolean(management) },
    current: snapshot,
    management,
    effectiveDisabled: currentIsOverride(snapshot),
    drift,
  };
}

function validateSaveInput(input) {
  const errors = {};
  if (typeof input?.enabled !== "boolean") errors.enabled = "启用状态必须是布尔值。";
  if (typeof input?.revision !== "string" || !REVISION_PATTERN.test(input.revision)) {
    errors.revision = "设置状态已过期，请重新加载。";
  }
  return Object.keys(errors).length === 0
    ? { ok: true, value: { enabled: input.enabled, revision: input.revision }, errors }
    : { ok: false, errors };
}

function getMainState() {
  const api = requireActiveMainApi();
  const settings = requireClaudeCodeSettings(api);
  const snapshot = settings.read(SETTING_PATH);
  return toViewState(snapshot, readManagement(api.storage));
}

function enableOverride(expectedRevision) {
  const api = requireActiveMainApi();
  const settings = requireClaudeCodeSettings(api);
  const current = settings.read(SETTING_PATH);
  if (current.revision !== expectedRevision) {
    throw new Error("Claude Code 设置已被其他进程修改，请重新加载后再试。");
  }

  let management = readManagement(api.storage);
  if (!management) {
    management = {
      version: MANAGEMENT_VERSION,
      phase: "pending",
      original: current.exists
        ? { exists: true, value: current.value }
        : { exists: false },
    };
    writeManagement(api.storage, management);
  }

  const updated = currentIsOverride(current)
    ? current
    : settings.write(SETTING_PATH, OVERRIDE_VALUE, current.revision);
  management = { ...management, phase: "active" };
  writeManagement(api.storage, management);
  return toViewState(updated, management);
}

function restoreOriginal(expectedRevision) {
  const api = requireActiveMainApi();
  const settings = requireClaudeCodeSettings(api);
  const current = settings.read(SETTING_PATH);
  if (current.revision !== expectedRevision) {
    throw new Error("Claude Code 设置已被其他进程修改，请重新加载后再试。");
  }

  const management = readManagement(api.storage);
  if (!management) return toViewState(current, null);
  if (snapshotMatchesOriginal(current, management.original)) {
    clearManagement(api.storage);
    return toViewState(current, null);
  }
  if (!currentIsOverride(current)) {
    throw new Error("claude-api 设置已被外部修改；为避免覆盖该改动，恢复操作已停止。");
  }

  const restored = management.original.exists
    ? settings.write(SETTING_PATH, management.original.value, current.revision)
    : settings.remove(SETTING_PATH, current.revision);
  clearManagement(api.storage);
  return toViewState(restored, null);
}

function forgetManagement() {
  const api = requireActiveMainApi();
  clearManagement(api.storage);
  return getMainState();
}

function startMain(api) {
  if (!api.ipc || typeof api.ipc.handle !== "function") {
    throw new Error("Claude API Skill Override Main IPC is unavailable.");
  }
  requireClaudeCodeSettings(api);
  activeMainApi = api;
  api.ipc.handle("get-state", () => getMainState());
  api.ipc.handle("save-settings", (input) => {
    const result = validateSaveInput(input);
    if (!result.ok) {
      const error = new Error("Claude API Skill Override settings are invalid.");
      error.details = result.errors;
      throw error;
    }
    return result.value.enabled
      ? enableOverride(result.value.revision)
      : restoreOriginal(result.value.revision);
  });
  api.ipc.handle("forget-management", () => forgetManagement());
}

function stopMain() {
  activeMainApi = null;
}

function settingsElement(documentApi, tag, className, text) {
  const element = documentApi.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function displayValue(snapshot) {
  if (!snapshot?.exists) return "未设置（等同 on）";
  if (typeof snapshot.value === "string") return snapshot.value;
  try {
    return JSON.stringify(snapshot.value);
  } catch {
    return "无法显示的值";
  }
}

function createSettingsPage(api, injectedDeps = {}) {
  const documentApi = injectedDeps.documentApi || globalThis.document;
  return {
    id: "claude-api-skill-override",
    title: "Claude API Skill Override",
    description: "管理 bundled claude-api skill 的用户级可见性。",
    iconSvg: [
      '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" ',
      'class="icon-sm inline-block align-middle" aria-hidden="true">',
      `<image width="20" height="20" href="${TWEAK_ICON_DATA_URL}"/></svg>`,
    ].join(""),
    render(root) {
      let disposed = false;
      let state = null;
      const removeListeners = [];
      root.innerHTML = "";
      root.append(
        settingsElement(documentApi, "h2", "text-lg font-medium text-token-text-primary", "Claude API Skill Override"),
        settingsElement(
          documentApi,
          "p",
          "mt-1 text-sm text-token-text-secondary",
          "将 bundled claude-api skill 设为 off，使其不向 Claude 展示，也不出现在斜杠菜单中。插件提供的 skills 不受影响。",
        ),
      );

      const scopeWarning = settingsElement(
        documentApi,
        "section",
        "mt-4 rounded-lg border border-token-border-warning bg-token-background-warning p-4",
      );
      scopeWarning.dataset.testid = "scope-warning";
      scopeWarning.append(
        settingsElement(documentApi, "p", "text-sm font-medium text-token-text-primary", "用户级共享设置"),
        settingsElement(
          documentApi,
          "p",
          "mt-2 text-sm text-token-text-secondary",
          "此 Tweak 在你点击保存后修改 Claude Code 用户设置。Claude Desktop 与终端 Claude Code 默认读取同一份设置，因此两者都会受到影响；这不是 Desktop 专用覆盖。",
        ),
      );
      root.append(scopeWarning);

      const enabledRow = settingsElement(
        documentApi,
        "section",
        "mt-4 flex items-center gap-3 rounded-lg border border-token-border-default p-4",
      );
      const enabled = settingsElement(documentApi, "input", "cursor-interaction");
      enabled.type = "checkbox";
      enabled.id = "claude-api-skill-override-enabled";
      enabled.dataset.testid = "enabled";
      const enabledLabel = settingsElement(
        documentApi,
        "label",
        "text-sm font-medium text-token-text-primary",
        "由此 Tweak 管理并禁用 claude-api",
      );
      enabledLabel.htmlFor = enabled.id;
      const enabledError = settingsElement(documentApi, "p", "text-sm text-token-text-error");
      enabledError.dataset.testid = "enabled-error";
      enabledRow.append(enabled, enabledLabel, enabledError);
      root.append(enabledRow);

      const statusSection = settingsElement(
        documentApi,
        "section",
        "mt-4 rounded-lg border border-token-border-default bg-token-background-secondary p-4",
      );
      const currentStatus = settingsElement(
        documentApi,
        "p",
        "text-sm text-token-text-primary",
        "当前值：正在加载…",
      );
      currentStatus.dataset.testid = "current-status";
      const managementStatus = settingsElement(
        documentApi,
        "p",
        "mt-2 text-sm text-token-text-secondary",
        "管理状态：正在加载…",
      );
      managementStatus.dataset.testid = "management-status";
      statusSection.append(currentStatus, managementStatus);
      root.append(statusSection);

      root.append(settingsElement(
        documentApi,
        "p",
        "mt-4 text-sm text-token-text-secondary",
        "skillOverrides 通常会实时重载；新会话一定会读取更新后的设置。卸载或全局禁用 Tweak 前，请先取消勾选并保存以恢复首次接管前的值。",
      ));

      const message = settingsElement(
        documentApi,
        "p",
        "mt-3 text-sm text-token-text-secondary",
        "正在加载设置…",
      );
      message.dataset.testid = "message";

      const actions = settingsElement(documentApi, "div", "mt-4 flex flex-wrap items-center gap-3");
      const saveButton = settingsElement(
        documentApi,
        "button",
        "border-token-border cursor-interaction inline-flex h-8 items-center rounded-lg border px-3 text-sm text-token-text-primary",
        "保存",
      );
      saveButton.type = "button";
      saveButton.dataset.testid = "save";
      const restoreButton = settingsElement(
        documentApi,
        "button",
        "text-sm text-token-text-link-foreground hover:underline cursor-interaction",
        "恢复接管前的值",
      );
      restoreButton.type = "button";
      restoreButton.dataset.testid = "restore";
      const forgetButton = settingsElement(
        documentApi,
        "button",
        "text-sm text-token-text-link-foreground hover:underline cursor-interaction",
        "只清除管理记录",
      );
      forgetButton.type = "button";
      forgetButton.dataset.testid = "forget";
      forgetButton.hidden = true;
      actions.append(saveButton, restoreButton, forgetButton);
      root.append(message, actions);

      const listen = (element, type, listener) => {
        element.addEventListener(type, listener);
        removeListeners.push(() => element.removeEventListener(type, listener));
      };

      const renderState = (next) => {
        state = next;
        enabled.checked = Boolean(next.settings?.enabled);
        currentStatus.textContent = `当前值：${displayValue(next.current)}；claude-api ${next.effectiveDisabled ? "已禁用" : "未被 off 禁用"}`;
        if (next.drift) {
          managementStatus.textContent = "管理状态：检测到外部改动，恢复前不会覆盖该值";
        } else if (next.management) {
          managementStatus.textContent = `管理状态：${next.management.phase === "active" ? "已接管" : "等待完成"}；原值 ${displayValue(next.management.original)}`;
        } else {
          managementStatus.textContent = "管理状态：未接管";
        }
        restoreButton.disabled = !next.management;
        forgetButton.hidden = !next.drift;
      };

      const loadState = async () => {
        message.textContent = "正在加载设置…";
        try {
          const next = await api.ipc.invoke("get-state");
          if (disposed) return;
          renderState(next);
          message.textContent = "设置已加载；未执行写入";
        } catch (error) {
          if (!disposed) message.textContent = `加载失败：${sanitizeError(error)}`;
        }
      };

      const saveState = async (requestedEnabled) => {
        if (!state?.current?.revision) {
          enabledError.textContent = "设置尚未加载。";
          return;
        }
        enabledError.textContent = "";
        saveButton.disabled = true;
        restoreButton.disabled = true;
        try {
          const next = await api.ipc.invoke("save-settings", {
            enabled: requestedEnabled,
            revision: state.current.revision,
          });
          if (disposed) return;
          renderState(next);
          message.textContent = requestedEnabled
            ? "已保存：claude-api = off"
            : "已恢复接管前的值";
        } catch (error) {
          if (!disposed) {
            const failure = sanitizeError(error);
            await loadState();
            if (!disposed) message.textContent = `保存失败：${failure}；已重新加载当前设置`;
          }
        } finally {
          if (!disposed) saveButton.disabled = false;
        }
      };

      const forget = async () => {
        try {
          const next = await api.ipc.invoke("forget-management");
          if (disposed) return;
          renderState(next);
          message.textContent = "已清除管理记录；当前 Claude Code 设置未被修改";
        } catch (error) {
          if (!disposed) message.textContent = `清除失败：${sanitizeError(error)}`;
        }
      };

      listen(saveButton, "click", () => saveState(enabled.checked));
      listen(restoreButton, "click", () => saveState(false));
      listen(forgetButton, "click", forget);
      void loadState();
      return () => {
        if (disposed) return;
        disposed = true;
        for (const remove of removeListeners.splice(0)) remove();
      };
    },
  };
}

function sanitizeError(error) {
  const message = error instanceof Error ? error.message : String(error || "unknown error");
  return message.slice(0, 500);
}

function startRenderer(api, injectedDeps = {}) {
  stopRenderer();
  const settingsHandle = api.settings
    ? api.settings.registerPage(createSettingsPage(api, injectedDeps))
    : null;
  const lifecycle = {
    stop() {
      settingsHandle?.unregister();
      if (rendererLifecycle === lifecycle) rendererLifecycle = null;
    },
  };
  rendererLifecycle = lifecycle;
  return lifecycle;
}

function stopRenderer() {
  rendererLifecycle?.stop();
}

function start(api) {
  activeProcess = api.process;
  if (api.process === "main") return startMain(api);
  if (api.process === "renderer") return startRenderer(api);
  return null;
}

function stop() {
  if (activeProcess === "main") stopMain();
  if (activeProcess === "renderer") stopRenderer();
  activeProcess = null;
}

module.exports = {
  start,
  stop,
  __test: {
    SETTING_PATH,
    OVERRIDE_VALUE,
    MANAGEMENT_KEY,
    MANAGEMENT_VERSION,
    readManagement,
    valuesEqual,
    snapshotMatchesOriginal,
    currentIsOverride,
    toViewState,
    validateSaveInput,
    getMainState,
    enableOverride,
    restoreOriginal,
    forgetManagement,
    createSettingsPage,
    displayValue,
    sanitizeError,
    startMain,
    stopMain,
    startRenderer,
    stopRenderer,
  },
};
