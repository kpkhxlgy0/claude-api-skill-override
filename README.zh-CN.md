# Claude++ Claude API Skill Override

[English](README.md)

通过一个严格声明的 Claude Code 用户设置路径管理 bundled `claude-api` skill。Tweak 内部默认关闭；安装或加载 Tweak 时不会修改 Claude Code 设置。

> **共享作用范围：**只有在设置页显式启用并保存后，Tweak 才会修改用户级 Claude Code 设置。Claude Desktop 与终端 Claude Code 默认读取同一份用户设置，因此两者都会受到影响。这不是 Desktop 专用覆盖。

## 环境要求

- Windows 10 或更新版本。
- [PowerShell 7](https://learn.microsoft.com/powershell/scripting/install/installing-powershell-on-windows) 或更新版本（`pwsh`）。
- 已安装 Claude Code Desktop 和 [Claude++](https://github.com/kpkhxlgy0/claude-plusplus) v0.2.5 或更新版本。

普通用户不需要 Node.js。只有开发和兼容性测试需要 Node.js 24 或更新版本。

## 安装

只创建 Claude++ Tweak Junction：

```powershell
pwsh -NoProfile -File .\Inject-ClaudePlusPlus.ps1 -CheckOnly
pwsh -NoProfile -File .\Inject-ClaudePlusPlus.ps1
```

创建 Junction 和加载 Tweak 只会注册 Main handlers 与设置页，不会创建或修改 `settings.json`。

进入 **设置 > TWEAKS > Claude API Skill Override**，阅读共享作用范围警告，勾选 **由此 Tweak 管理并禁用 claude-api**，然后点击 **保存**。只有这次显式保存才会写入：

```json
{
  "skillOverrides": {
    "claude-api": "off"
  }
}
```

Claude Code 通常会在运行中重载 `skillOverrides`，但不保证当前回合已经显示的技能列表立即刷新。新会话一定会读取保存后的值。

全局禁用 Tweak 或移除 Junction 前，请取消勾选并保存，或点击 **恢复接管前的值**。

只移除本 Tweak Junction：

```powershell
pwsh -NoProfile -File .\Uninject-ClaudePlusPlus.ps1 -CheckOnly
pwsh -NoProfile -File .\Uninject-ClaudePlusPlus.ps1
```

## 工作方式

用户显式启用时，Tweak 会：

1. 只读取 `skillOverrides.claude-api`，记录该 leaf 是否存在以及原始 JSON 值；
2. 先保存恢复记录，再尝试写入 `"off"`；
3. 只使用最近一次读取返回的整文件 revision 写入声明过的 leaf；
4. 在语义上保留所有无关设置。

用户显式恢复时，Tweak 会写回记录的原值；如果该 leaf 原本不存在，则删除它。删除原本不存在的 leaf 后可能保留空的 `"skillOverrides": {}` 对象，这与缺少该 override 在语义上等价。

如果管理期间其他进程修改了该 leaf，恢复操作会停止，不会覆盖外部值。设置页随后会显示 **只清除管理记录**；该操作不会修改 Claude Code 设置。

如果 Claude Code 设置已写入成功，但最终 Tweak 元数据保存失败，等待完成的恢复记录仍会保留到下次加载。

## 作用范围与限制

- `"off"` 会按照 Claude Code 的 skill override 语义向 Claude 隐藏 bundled skill、从 `/` 菜单移除，并拒绝直接调用。
- 缺少 `skillOverrides.claude-api` 等同于默认的 `"on"` 行为。
- Plugin 提供的 skills 不受 `skillOverrides` 控制。
- 本 Tweak 只拥有 `skillOverrides.claude-api`，没有 startup-environment 或 unrestricted filesystem 权限。
- 默认目标是 `~/.claude/settings.json`；如果 `CLAUDE_CONFIG_DIR` 重定向了 Claude 用户目录，则目标为该目录中的 `settings.json`。
- Claude Desktop 与终端 Claude Code 默认共享用户设置。优先级更高的项目、项目本地、命令行或 managed 设置仍可能改变最终效果。
- Claude Code 没有文档化的 Desktop-only 单 bundled-skill 环境变量。`disableBundledSkills` 与 `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS` 会禁用全部 bundled skills，因此本 Tweak 不使用它们。
- `CLAUDE_CONFIG_DIR` 会重定向整个 Claude 用户目录，包括认证、插件、用户 skills、agents、memory 和设置；本 Tweak 不把它当作单技能隔离方案。
- Revision 检查可以发现过期界面状态和已测试窗口内的外部修改。Node 标准文件系统 API 不提供跨进程 compare-and-swap，因此任意外部写入者仍可能命中最终原子 rename 前的极小竞态窗口。
- Main Tweak 是受信任的本地 Node.js 代码。Claude++ permission 限制受支持的 API 能力面，但不是针对恶意 Tweak 代码的操作系统沙箱。

## 恢复方式

推荐恢复流程：

1. 打开 Tweak 设置页；
2. 取消管理勾选并保存，或点击 **恢复接管前的值**；
3. 确认页面显示 **未接管** 后，再全局禁用或卸载 Tweak。

如果页面报告外部 drift，可以保留外部值并点击 **只清除管理记录**；也可以显式重新启用并保存，再次写入 `"off"`，同时继续保留最初的恢复点。

如果尚未恢复就移除了 Junction，可重新安装本 Tweak，再通过设置页恢复。恢复元数据位于 Claude++ Tweak data 中，普通 uninject 或非 purge 的 Claude++ uninstall 不会删除它。

## 开发

运行独立、manifest、兼容性 fixture 和 Junction 安全测试：

```powershell
npm test
npm run test:windows
```

使用 Claude++ 源码 checkout 做兼容性验证：

```powershell
$TweakRoot = (Get-Location).Path
$ClaudePlusPlusRoot = (Resolve-Path ..\claude-plusplus).Path
Set-Location $ClaudePlusPlusRoot
node --import tsx `
  (Join-Path $TweakRoot "scripts/compatibility/validate-claudeplusplus.mjs") `
  $ClaudePlusPlusRoot $TweakRoot
```

预期输出（`runtime` 为参与验证的 Claude++ checkout 版本）：

```text
claudeplusplus-compatibility=passed runtime=<host-version> tweak=0.1.0
```

## 开源协议

[MIT License](LICENSE)
