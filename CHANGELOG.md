# Changelog

## Haxo 0.2.0 · 2026-12-27

- `/models` shows live Llama and Ollama lists, visible Codex entries and searchable provider catalogs. Switch models without entering the same provider details again. `/model` remains an alias.
- The menu keeps exact commands visible and shows the choices for `/mode`.
- Streaming output now separates tool calls, results and errors. Review proposed edits and the matching permission scope before approving.

- The first run opens a searchable provider list. Haxo skips key entry when credentials are available and returns to model selection after saving.
- The terminal now shows a responsive Haxo wordmark, mode-colored prompt and project context. The built-in OpenRouter list includes GLM 5.3 Flash.
- Setup preserves your draft, reports save failures and leaves an unreadable global config in place.
- Only the standalone `haxo update` command invokes the updater. Prompts can include the word `update`.
- The picker skips provider names that have no runtime adapter. Existing adapter names still accept custom model IDs.

## Haxo 0.1.1 · 2026-12-24

- Added installer options and packaging for npm distribution.

## Haxo 0.1.0 · 2026-12-24

- Renamed the release assets to Haxo and restarted version numbering at 0.1.0.

## Haxford history

The earlier project used a separate version series. The 0.1.0 through 0.5.0 entries below were reconstructed from commit subjects on 24 December 2026.

### Previously unversioned changes

- `docs/decisions/agent-runtime.md`: decision record H0 on the runtime, provider and orchestration boundaries, with a measured provider comparison.
- `src/budget/request.ts`: a request-budget calculator with eight tests. The agent loop does not call it yet.

### Fixed

- TUI: the composer keeps accepting input while the slash-command popup is open, and `Esc` dismisses the popup without discarding the input or aborting the turn ([#1](https://github.com/Haxford/Haxo-Agent/pull/1)).

## 0.5.0 · 2026-08-23

### Added

- Standing context loaded at the start of every session: `~/.haxford/init.md`, the project's `AGENTS.md` and `./.haxfordcontext`.
- Skills are also scanned from `~/.agents/skills`, shared with other agent harnesses. The primary skills directory wins when two skills have the same name.
- Multiline composer: `alt+enter`, a trailing backslash and kitty `shift+enter` continue a line.
- The context gauge reads the latest turn's window rather than a cumulative total, and a usage footer shows token counts.

### Changed

- The transcript re-renders at most ten times a second while the model streams, which the commit recorded as 9.1 times fewer repaints.

### Fixed

- A skill scan that stopped early on a sentinel file name.

## 0.4.0 · 2026-08-23

### Added

- `/skills` and `/agents` panels that list loaded skills and named agents.
- The activity line shows how many prompts are queued.

### Fixed

- Error paths are redacted before a session is written to disk, and `webfetch` output and errors are redacted.
- The launcher resolves the binary relative to its own location and no longer contains a machine-specific path.
- Layout is guarded at 80 columns, and an unknown command no longer appends text to the composer.

## 0.3.0 · 2026-08-23

### Added

- Named agents: agent definitions are loaded, resolved and passed to the loop, and the `task` tool takes an agent parameter.
- An MCP client module in `src/mcp/`. It is not connected to the agent loop.
- Prompt queueing.

### Fixed

- Sixteen findings from a security audit, each with a regression test: two critical and four high. See [the audit](docs/development/security-audit.md).

## 0.2.0 · 2026-08-22

### Added

- Extensions: TypeScript files in `~/.haxford/extensions/` load at startup, and `/reload` rescans them.
- Skills are listed in the system prompt.
- `~/.haxford/EXTENDING.md`, the guide the agent reads when asked to extend itself.

### Changed

- The installer downloads checksum-verified tarballs and offers `-baseline` builds for x86-64 CPUs without AVX2.

## 0.1.0 · 2026-08-22

First tagged release.

### Fixed

- `bash` reaps orphaned grandchild processes on timeout or abort so that output pipes close (a macOS hang).
