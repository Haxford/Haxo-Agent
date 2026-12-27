# Troubleshooting

Each entry gives a symptom, its cause and where the fix is described.

## Startup and the terminal

**I can only launch Haxo with `bun run dev`.**
Run `command -v haxo` and `haxo --version`. If the command is missing, check that `~/.local/bin` is on your `PATH`. From a source checkout, `bun run compile` creates `./haxo`. See [installation](../README.md#install) before linking it over a previous build.

**haxo exits with code 2 and a hint when its output is piped.**
Interactive mode needs a terminal. Use print mode with `-p` for scripts and pipes. See [print mode](usage.md#print-mode).

**The screen tears or shows stray characters while the model streams.**
haxo brackets each frame with terminal mode 2026. A terminal that mishandles the mode can be told to skip it with `HAXO_NO_SYNC=1`. Output that is not a terminal, and `TERM=dumb`, never use it. See [environment variables](environment-variables.md).

**The installer leaves a binary that fails with `not found` or `SIGILL`.**
The installer selects a build by probing the CPU. On Alpine or an x86-64 CPU without AVX2 it installs a musl or `-baseline` build. If no release build matches, build from source. See [installation](../README.md#install).

**An unknown slash command opens the help panel.**
The built-in commands are listed in the [command reference](commands.md). An extension can add more.

**Haxo exits with code 2 for an invalid mode.**
Choose `--mode build`, `--mode auto` or `--mode plan`. Inside Haxo, `/mode` cycles modes.

## Providers and credentials

**The key form stays open.**
Enter a non-empty key for a hosted provider. Tab switches to the URL field. Use HTTPS for remote services. If Haxo says it could not save, check that the global config contains valid JSON and that you can write to its directory. The default file is `~/.config/haxo/haxo.json`. Haxo keeps the original when parsing fails. Keep credentials out of bug reports.

**I saved a key but the provider asks again after a restart.**
Check whether a project [config](configuration.md) replaces the same provider's settings. You can use the provider's environment variable to supply the key outside the project. A local save does not guarantee that the provider accepts a key. If the first request returns 401, use `/connect` to replace it.

**The selected model disappears after restart.**
Reopen the same project directory. If Haxo reported a session-only choice, check that it can write `.haxo/state.json`. A model passed with `-m` applies to a single run.

**A provider needs setup.**
Select it in `/models` and press Enter. For Ollama or llama.cpp, start the server and check its host. For a hosted service, connect an account or set the [provider's environment variable](providers.md#auth-precedence).

**A request fails with a missing-key error.**
haxo looked in the config key, the provider's own resolver, the environment variable and the opencode auth store, and found none. See [auth precedence](providers.md#auth-precedence).

**The `codex` provider returns 401.**
The stored login token was rejected. Run `codex login`. haxo refreshes an expired token when a refresh token is present. See [Codex](providers.md#codex-chatgpt-login).

**A key fails with a quota or billing error and is not retried.**
Quota and billing errors fail without a retry because they cannot succeed until the account is topped up. See [retry](sessions.md#tools-retry-and-the-loop).

**Local models are missing or offline.**
Press Ctrl+U to clear the search. In `/models` press Tab, select `llamacpp` or `ollama` and check the status. Start the server and press Ctrl+R. An empty list means the server returned no models. An offline list can still show locally installed names. Check `providers.<name>.baseURL` and any host overrides. See [Llama port detection](providers.md#llamacpp-llama-server) and [Ollama](providers.md#ollama-local-vs-cloud).

**Codex reports an unsupported model.**
Refresh the model list in the Codex CLI, then reopen `/models` and select a visible model. Check for an explicit `-m` override or a custom model ID. ChatGPT login and the OpenAI API can have different catalogs.

## Permissions

**Print mode refuses a tool that works in the TUI.**
Print mode has no dialog, so any action that would prompt is denied. Allow the action with an explicit `allow` rule, or run with `--mode auto`. See [print mode](usage.md#print-mode).

**A command asks for approval every time.**
Press `l` only if the displayed [approval scope](permissions.md#approval-scope) is appropriate for the rest of the turn. Each new prompt starts with the configured rules.

**A read-only command is refused in `plan` mode.**
`plan` mode allows only commands it positively recognizes as read-only. A command with shell-control characters is never classed as read-only. See the [read-only allowlist](permissions.md#read-only-bash-allowlist).

## Sessions

**`/sessions` does not list a session.**
Sessions are stored per working directory. A session started in another directory does not appear. `HAXO_DATA_DIR` changes where sessions are stored. See [storage layout](sessions.md#storage-layout).

**A resumed session is missing its title or timestamp.**
The transcript still loads when the metadata file is missing or corrupt. Only the picker's title and time are lost. See [metadata file](session-format.md#metadata-file).

## Context and local models

**A local model fails with a context-length error, or the conversation is compacted too early.**
haxo reads the context limit from a fixed table: 32,000 tokens for Ollama and 200,000 for unknown models and gateways. A model served with a different window is not detected. Explicit per-endpoint limits are not available in configuration. See [context windows](providers.md#context-windows) and [compaction](sessions.md#compaction).
