# Security

How haxo handles trust, credentials, and untrusted content — and what it deliberately does not do.

## Trust model

haxo runs as a single process with the permissions of the user who launched it. There is no sandbox, no container, and no filesystem jail: a `bash` command the agent runs can do anything your shell can. Treat a session as "this program may modify my workspace and run commands" — because in `auto` mode, or after an `always` answer, it will.

Mitigations are procedural, not architectural:

- [Permission modes](permissions.md) gate every mutating tool call. `plan` mode denies writes outright and restricts bash to a [read-only allowlist](permissions.md#read-only-bash-allowlist) that answers "no" to anything it does not positively recognise.
- Compound bash commands are split on every shell boundary and every part must be permitted — approving `git status` never vouches for `git status && rm -rf /`.
- Denials are never remembered. Only approvals persist, and only to machine-local files.

For defense in depth, run haxo inside a container or VM when working against an untrusted checkout. There is no built-in integration yet.

## Credentials

Where API keys can live, best first:

1. **Environment variables** (`ANTHROPIC_API_KEY`, …) — never touch disk.
2. **opencode's auth store** (`~/.local/share/opencode/auth.json`) — read read-only; haxo never writes it.
3. **Global config** (`~/.config/haxo/haxo.json`) — written by `/connect` with mode `600`. Keys here stay on your machine but sit in a JSON file.
4. **Project config** — supported but discouraged; flagged at startup (see below).

Startup inspects all three config layers and prints `[security]` warnings to stderr before the first turn:

- An `apiKey` in project config or project-local config — both are easy to commit by accident.
- A credential-bearing global config whose file mode lets group or world read it (with the exact `chmod 600` to fix it).
- An unknown provider with no `baseURL`. Use a [supported adapter](providers.md#custom-providers) even when supplying a custom endpoint.

The codex token refresh merge-writes back to `auth.json` preserving unknown fields, with mode `600`.

## Machine-local files

Two files under `.haxo/` in a project are machine-local and must not be committed:

| File | Written by | Contents |
|---|---|---|
| `settings.local.json` | Local configuration | Machine-specific overrides, including permission rules |
| `state.json` | `/models` picker | Last chosen model spec |

Neither is created in a fresh checkout by haxo itself — add them to `.gitignore` if you commit projects that use haxo. Treat their contents as untrusted input when reading config: they live inside the workspace the agent writes to.

## Untrusted content

Everything the model reads — repository files, tool output, `AGENTS.md`, and pages fetched through [webfetch](tools.md#webfetch) — becomes part of its context. A malicious page or file can attempt prompt injection: instructions that try to make the agent fetch something odd, edit files it should not, or exfiltrate content via another `webfetch` call.

The permission engine is the boundary that matters: injected instructions still have to pass the same rules as everything else. Practical guidance:

- Work in `build` or `plan` mode when reading untrusted material; deny prompts you did not expect.
- Keep `auto` mode scoped with [`permission.trust`](permissions.md#scoped-trust).
- Prefer explicit `deny` rules for paths that must never change (e.g. `"edit": { ".github/**": "deny" }`).

## Network traffic

The terminal can fetch the public OpenRouter model catalog on startup and check whether Ollama and llama.cpp are running. A local model alone does not guarantee an offline session. The selected provider receives the model request, including any context and tool results included in that turn. Codex can refresh its login token. See [provider attribution](providers.md#attribution).

Saving a credential in `/connect` does not send a verification request. Connecting OpenRouter refreshes its public catalog. The updater contacts GitHub. Tools, shell commands and extensions can make their own network requests.

## Reporting vulnerabilities

Follow the [private reporting instructions](../SECURITY.md).
