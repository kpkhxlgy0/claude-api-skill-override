# Claude API Skill Override for Claude++

[简体中文](README.zh-CN.md)

Manage the bundled `claude-api` skill through a narrowly declared Claude Code user-setting path. The Tweak is disabled internally by default and does not change Claude Code settings when it is installed or loaded.

> **Shared scope:** after you explicitly enable and save the override, it changes the user-level Claude Code setting read by both Claude Desktop and terminal Claude Code by default. This is not a Desktop-only override.

## Requirements

- Windows 10 or newer.
- [PowerShell 7](https://learn.microsoft.com/powershell/scripting/install/installing-powershell-on-windows) or newer (`pwsh`).
- Claude Code Desktop with [Claude++](https://github.com/kpkhxlgy0/claude-plusplus) v0.2.5 or newer.

End users do not need Node.js. Node.js 24 or newer is required only for development and compatibility tests.

## Install

Create only the Claude++ Tweak Junction:

```powershell
pwsh -NoProfile -File .\Inject-ClaudePlusPlus.ps1 -CheckOnly
pwsh -NoProfile -File .\Inject-ClaudePlusPlus.ps1
```

Installing the Junction and loading the Tweak only register its Main handlers and Settings page. They do not create or modify `settings.json`.

Open **Settings > TWEAKS > Claude API Skill Override**, review the shared-scope warning, enable management for `claude-api`, and then use the save action. That explicit save writes:

```json
{
  "skillOverrides": {
    "claude-api": "off"
  }
}
```

Claude Code normally reloads `skillOverrides` while running, but a currently rendered skill list is not guaranteed to refresh in the same turn. A new session always reads the saved value.

Before disabling the Tweak globally or removing its Junction, clear the management checkbox and save, or use the action that restores the value from before management.

Remove only this Tweak Junction with:

```powershell
pwsh -NoProfile -File .\Uninject-ClaudePlusPlus.ps1 -CheckOnly
pwsh -NoProfile -File .\Uninject-ClaudePlusPlus.ps1
```

## Behavior

When explicitly enabled, the Tweak:

1. Reads only `skillOverrides.claude-api` and records whether the leaf existed and its previous JSON value.
2. Saves the recovery record before attempting to write `"off"`.
3. Writes only the declared leaf using the whole-file revision returned by the preceding read.
4. Preserves unrelated settings semantically.

When explicitly restored, the Tweak writes the recorded value back or removes the leaf if it was originally absent. Removing an originally absent leaf may leave an empty `"skillOverrides": {}` object; this is semantically equivalent to the missing override.

If another process changes the leaf while the Tweak is managing it, restoration stops instead of overwriting the external value. The Settings page then offers **Clear only the management record**, which does not modify Claude Code settings.

If a settings write succeeds but saving the final Tweak metadata fails, the pending recovery record remains available for the next load.

## Scope and limitations

- `"off"` hides the bundled skill from Claude, removes it from the `/` menu, and rejects direct invocation through Claude Code's skill-override behavior.
- Missing `skillOverrides.claude-api` is equivalent to the default `"on"` behavior.
- Plugin-provided skills are not controlled by `skillOverrides`.
- This Tweak owns exactly `skillOverrides.claude-api`; it has no startup-environment or unrestricted filesystem permission.
- The default target is `~/.claude/settings.json`, or `settings.json` under `CLAUDE_CONFIG_DIR` when that variable redirects the Claude user directory.
- Claude Desktop and terminal Claude Code share user settings by default. Project, local-project, command-line, or managed settings with higher precedence may change the effective result.
- Claude Code does not provide a documented Desktop-only environment variable for one exact bundled-skill override. `disableBundledSkills` and `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS` disable every bundled skill and are intentionally not used here.
- `CLAUDE_CONFIG_DIR` redirects the entire Claude user directory, including authentication, plugins, user skills, agents, memory, and settings; it is not used as a single-skill isolation mechanism.
- Revision checks detect stale UI state and external changes in tested windows. Node's standard filesystem API has no cross-process compare-and-swap, so an arbitrary external writer can still race the small interval before the final atomic rename.
- A Main Tweak is trusted local Node.js code. Claude++ permissions restrict the supported API surface; they are not an operating-system sandbox against malicious Tweak code.

## Recovery

Preferred recovery:

1. Open the Tweak Settings page.
2. Clear the management checkbox and save, or use the restore action.
3. Confirm that the page reports that the setting is not managed before disabling or uninstalling the Tweak.

If external drift is reported, either keep the external value and clear only the management record, or explicitly re-enable and save to write `"off"` again while preserving the original recovery point.

If the Junction was removed before restoration, reinstall it and use the Settings page to restore the recorded value. The recovery metadata is stored in Claude++ Tweak data and is preserved by a normal uninject or non-purge Claude++ uninstall.

## Development

Run standalone, manifest, compatibility-fixture, and Junction safety tests:

```powershell
npm test
npm run test:windows
```

Validate against a Claude++ source checkout:

```powershell
$TweakRoot = (Get-Location).Path
$ClaudePlusPlusRoot = (Resolve-Path ..\claude-plusplus).Path
Set-Location $ClaudePlusPlusRoot
node --import tsx `
  (Join-Path $TweakRoot "scripts/compatibility/validate-claudeplusplus.mjs") `
  $ClaudePlusPlusRoot $TweakRoot
```

Expected output (`runtime` is the tested Claude++ checkout version):

```text
claudeplusplus-compatibility=passed runtime=<host-version> tweak=0.1.0
```

## License

[MIT License](LICENSE)
