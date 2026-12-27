# Configuration

Haxo loads three JSON files in order. Later files take priority. Permission rules merge by pattern and provider settings merge by provider name.

## Config files

| Layer | Path | Notes |
|---|---|---|
| Global | `~/.config/haxo/haxo.json` (or `$XDG_CONFIG_HOME/haxo/haxo.json`) | User-wide defaults. |
| Project | `./haxo.json` | Project defaults. Keep credentials out of this file. |
| Project-local | `./.haxo/settings.local.json` | Machine-local overrides. Keep this file out of version control. |

A fourth file is config-adjacent but not a config layer: `.haxo/state.json`, written when you pick a model in the `/models` picker so the choice survives restarts. It holds `{ "model": "provider/model" }` only — see [model resolution](usage.md#model-resolution) for where it sits in the precedence order.

Three standing-context files are read verbatim and prepended to the system prompt: `~/.haxo/init.md`, the project's `AGENTS.md` and `./.haxocontext`. See [Using haxo → context files](usage.md#context-files).

## Merge rules

- **Scalars** (`model`, `maxTurns`, `autoCompactAt`): later layer wins outright.
- **`providers`** — a later entry for a provider replaces that provider's entire settings object. A project entry for `openrouter` can hide a globally saved key even if it only sets `models`. Other providers keep their settings.
- **`permission`**: merged per-pattern — a local file that names a single `bash` pattern does not replace every `bash` rule from a lower layer. Two pattern records merge pattern by pattern; a bare action (`"bash": "deny"`) replaces the whole entry for that tool.

## Full schema

```json
{
  "model": "anthropic/claude-sonnet-5",
  "providers": {
    "openrouter": {
      "apiKey": "sk-or-...",
      "baseURL": "https://openrouter.ai/api/v1",
      "models": ["deepseek/deepseek-chat-v3.1", "anthropic/claude-sonnet-5", "openai/gpt-5.2"]
    }
  },
  "permission": {
    "read": "allow",
    "write": "ask",
    "edit": "ask",
    "bash": {
      "git status": "allow",
      "git diff *": "allow",
      "rm *": "deny",
      "*": "ask"
    },
    "trust": {
      "paths": ["src/**"],
      "commands": ["bun test", "git status"]
    }
  },
  "maxTurns": 100,
  "autoCompactAt": 0.9,
  "theme": "violet"
}
```

### Fields

| Field | Type | Default | Description |
|---|---|---|---|
| `model` | string | — | `"provider/model"` spec. `-m`/`--model`, the named agent and the project's saved model win over it, and `HAXO_MODEL` is the last fallback. There is no built-in default. See [model resolution](usage.md#model-resolution). |
| `providers` | object | — | Per-provider overrides. See below. |
| `permission` | object | — | [Permission rules](permissions.md#rules). |
| `permission.trust` | object | — | Scopes what `auto` mode may do without a prompt. Blocks from several config layers add together. See [Permissions → scoped trust](permissions.md#scoped-trust). |
| `maxTurns` | number | `100` | Max loop turns per prompt before the run stops with reason `max_turns`. |
| `autoCompactAt` | number | `0.9` | Auto-compact when context usage exceeds this fraction (0–1). See [Sessions → compaction](sessions.md#compaction). |
| `theme` | string | — | Name of a theme in `~/.haxo/themes`. The `HAXO_THEME` env var overrides it. See [Extending → themes](extending.md#4-themes). |

### `providers` entries

| Field | Description |
|---|---|
| `apiKey` | API key for this provider. Overrides the env var and opencode-store fallback. |
| `baseURL` | Custom endpoint — for proxies, gateways, or self-hosted OpenAI-compatible servers. |
| `models` | Explicit model IDs to keep alongside discovered entries in `/models`. |

Use a [built-in provider](providers.md#built-in-providers) with the protocol your server expects. You can add model IDs and override the endpoint. A new provider name requires a runtime adapter.

## Environment variables

haxo reads a handful of runtime variables (`HAXO_MODEL`, `HAXO_DATA_DIR`, `OPENCODE_AUTH_PATH`, `CODEX_HOME`, …) plus one key per provider. The full reference lives in [Environment variables](environment-variables.md).

## Security

Prefer the environment or opencode's auth store for API keys. A `providers.<name>.apiKey` in `haxo.json` ships the secret into the repo if committed. If you must use a config key, add `haxo.json` to `.gitignore` — or better, keep keys out of project config entirely and let the env-var / opencode-store fallback handle them.

Keep `.haxo/settings.local.json` out of version control and inspect it before running Haxo in an unfamiliar checkout. The interactive approval prompt only remembers matches during the current turn.

## Next

- [Providers](providers.md) - the auth precedence and per-provider keys.
- [Permissions](permissions.md) - the `permission` block in detail.
- [Security](security.md) - credential storage guidance and startup warnings.
- [Environment variables](environment-variables.md) - the env-var reference.
- [Sessions](sessions.md) - `HAXO_DATA_DIR` and the storage layout.
