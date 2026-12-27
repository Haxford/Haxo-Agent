# Providers

haxo resolves models through nine built-in providers. A model is always referenced as a `"provider/model"` spec — the spec splits on the **first** slash, so model ids may themselves contain slashes (e.g. `openrouter/anthropic/claude-sonnet-5`). There is no built-in default: which model runs is decided by [model resolution](usage.md#model-resolution), and `HAXO_MODEL` is only the last fallback.

## Built-in providers

| Provider | Env key | Base URL | Wire protocol |
|---|---|---|---|
| `anthropic` | `ANTHROPIC_API_KEY` | — | Anthropic Messages |
| `openai` | `OPENAI_API_KEY` | — | OpenAI Responses |
| `openrouter` | `OPENROUTER_API_KEY` | `https://openrouter.ai/api/v1` | OpenAI chat |
| `ollama` | `OLLAMA_API_KEY` (optional), `OLLAMA_HOST` | `http://localhost:11434/v1` (default) | OpenAI chat |
| `llamacpp` | — (keyless), `LLAMACPP_HOST` | Llama desktop on `9931` or standalone on `8080` | OpenAI chat |
| `zai` | `Z_AI_API_KEY` | `https://api.z.ai/api/paas/v4` | OpenAI chat |
| `moonshot` | `MOONSHOT_API_KEY` | `https://api.moonshot.ai/v1` | OpenAI chat |
| `opencode` | `OPENCODE_API_KEY` | `https://opencode.ai/zen/v1` | OpenAI chat |
| `codex` | — (reads `~/.codex/auth.json`) | `https://chatgpt.com/backend-api/codex` | OpenAI Responses |

`kimi` is an alias for `moonshot` — `kimi/kimi-k2` resolves identically.

## Auth precedence

For any provider, credentials are tried in this order (first non-empty wins):

1. `providers.<name>.apiKey` in [config](configuration.md).
2. The provider's own resolver (codex login file, ollama's local daemon).
3. The provider's env key (e.g. `ANTHROPIC_API_KEY`).
4. opencode's auth store at `~/.local/share/opencode/auth.json` (read-only, `{type:"api",key}` entries only — `oauth` entries are ignored because haxo cannot refresh them). Override the path with `OPENCODE_AUTH_PATH`.

### Security note

Keep keys out of project config, including provider entries. Use an environment variable, the read-only OpenCode credential fallback or Haxo's global configuration. A project entry for the same provider replaces its global settings. See [configuration](configuration.md).

## Ollama: local vs cloud

Ollama is local-first — no key is needed against a local daemon at `http://localhost:11434`. Set `OLLAMA_HOST` to point elsewhere. When `OLLAMA_API_KEY` is set and no local host is pinned (or the host contains `ollama.com`), haxo targets the hosted service at `https://ollama.com/v1` instead.

Haxo reads model names from `GET /api/tags`. You can search the tag as well as the name. If the list is empty, add a model on the server and press **Ctrl+R** in the Ollama list.

## llama.cpp (llama-server)

Open `/models` and type a model name, or press **Tab** and choose `llamacpp`. No API key is needed. Haxo asks `GET /v1/models` for model IDs and sends the full selected ID to chat completions. For GGUF variants the picker shows the name and quantization separately. The detail line shows the complete ID.

The first configured endpoint wins.

1. `providers.llamacpp.baseURL` in Haxo configuration.
2. `LLAMACPP_HOST`, then `LLAMA_CPP_BASE_URL`, then the loopback port in `LLAMA_ARG_PORT`.
3. `http://127.0.0.1:9931/v1` when the Llama desktop index exists at `~/Library/Application Support/Llama/models.ini`.
4. `http://localhost:8080/v1` for standalone llama-server.

If the desktop server is offline, Haxo reads the section names from its local index. Start the server and press **Ctrl+R** to check live availability. An old `llamacpp/default` selection on the auto-detected desktop app opens the list once. Pick a model to save its real ID. `LLAMACPP_MODEL` adds an explicit ID for servers that need one.

## Codex (ChatGPT login)

Haxo reads visible entries from `models_cache.json` next to the Codex login. If an old saved model disappears from that catalog, the interactive picker asks for a replacement. An explicit `-m` or a model ID configured under the provider takes precedence. Account access can still change after the catalog was written.

The `codex` provider reuses a ChatGPT login performed by the `codex` CLI. haxo reads `$CODEX_HOME/auth.json`, falling back to `~/.codex/auth.json`. It extracts `tokens.access_token` and `tokens.account_id` and sends them as a bearer token plus a `chatgpt-account-id` header.

**Token refresh is automatic.** When the stored `access_token` is expired (or within 60s of it) and `tokens.refresh_token` is present, haxo performs the OAuth refresh exchange and merge-writes the result back into `auth.json` — preserving fields it does not model, and `chmod 600` on the file. Expiry is read from `tokens.expires_at` if present, otherwise from the access token's own JWT `exp` claim; a token with no discoverable expiry is never refreshed. Concurrent refreshes of the same file share one exchange.

A refresh that fails changes nothing: the stored token is used as-is, the provider returns 401 as before, and `codex login` still fixes it. `resolveModel` is synchronous, so it returns the stored token immediately and refreshes in the background — the *next* turn's resolution picks up the rotated token. Await `ensureCodexAuth()` instead where a refresh must complete first.

The token endpoint and client id default to the public values the `codex` CLI uses; override them with `CODEX_OAUTH_TOKEN_URL` and `CODEX_OAUTH_CLIENT_ID` if they ever change.

## /connect

Use `/models` to choose a model. Connected providers and local servers open directly. Use `/connect` to replace a key or change an endpoint. This keeps the current model selected.

Paste the key, check the endpoint and press Enter. Tab moves between key and URL. Use HTTPS for a remote endpoint or HTTP on loopback. Local servers can use an empty key. For a custom Ollama or llama.cpp host, use `OLLAMA_HOST` or `LLAMACPP_HOST`. Automatic checks of config overrides are limited to loopback and the provider's resolved target.

The dialog masks your input. Haxo writes credentials to the global JSON file with mode `0600` and preserves the old file on parse failure. **Saved means written to disk.** The CLI skips live key verification, so a mistyped key may fail on the first request. Connecting OpenRouter refreshes the public model catalog in the background.

### Optional verification

The provider library supports the following checks. The standalone CLI leaves this optional callback unset.

| Provider | Verification request | Auth header |
|---|---|---|
| `anthropic` | `GET https://api.anthropic.com/v1/models` | `x-api-key` + `anthropic-version: 2023-06-01` |
| `openai` | `GET https://api.openai.com/v1/models` | `Authorization: Bearer` |
| `openrouter` | `GET https://openrouter.ai/api/v1/key` | `Authorization: Bearer` |
| `zai` | `GET https://api.z.ai/api/paas/v4/models` | `Authorization: Bearer` |
| `moonshot` | `GET https://api.moonshot.ai/v1/models` | `Authorization: Bearer` |
| `opencode` | `GET https://opencode.ai/zen/v1/models` | `Authorization: Bearer` |
| `ollama` | `GET <host>/api/tags` (reachability, no key) | — |
| `llamacpp` | `GET <host>/health` (readiness, no key) | — |
| `codex` | none — trusted as-is | — |

OpenRouter uses its key-info endpoint rather than `/models`, which is unauthenticated there and would accept any string. A `baseURL` override replaces the base for whichever provider you give it (a trailing slash is trimmed), so a custom OpenAI-compatible gateway is verified at `<base>/models`. A custom provider with **no** base URL has nothing to check against and is trusted.

`codex` is exempt because it reuses a ChatGPT login token rather than an API key — see [above](#codex-chatgpt-login).

When enabled, verification accepts a successful response and reports authentication, network and status errors before saving.

## Attribution

Every outbound request identifies this client. OpenRouter reads `HTTP-Referer` and `X-Title`, which drive the per-app attribution on your OpenRouter dashboard:

```
HTTP-Referer: https://haxo.dev/haxo-agent
X-Title: Haxo-Agent
```

Every other provider gets a conventional `User-Agent` instead:

```
User-Agent: Haxo-Agent/0.1.1 (+https://haxo.dev/haxo-agent)
```

The client name, URL and version come from `src/providers/attribution.ts`. The version matches `package.json` and the terminal banner.

## Model picker

Open `/models` and search across providers by name or ID. For instance, `openrouter glm` matches both terms. The current provider comes first when the search is empty. **Enter** saves the full model ID for the project. The previous spelling `/model` still works.

- Llama and Ollama supply their own lists at startup and when you reopen the picker. Selecting a local server never takes you to key setup.
- Codex supplies the visible models from its local account cache. OpenRouter supplies its [public catalog](https://openrouter.ai/api/v1/models), including prices where available.
- For OpenAI, Anthropic, Moonshot, Z.AI and OpenCode, Haxo reads tool-capable models from the OpenCode cache at `$XDG_CACHE_HOME/opencode/models.json` (normally under `~/.cache`) when present.
- **Ctrl+R** within a local provider checks just that server. Elsewhere it checks local servers, rereads Codex and refreshes OpenRouter and [models.dev](https://models.dev/) for the current process. Catalog requests use no user keys.
- Hosted providers have bundled fallback IDs when catalog data is missing. Explicitly configured IDs remain available to browse. Listing a model cannot guarantee access, tool support or pricing for your account.

## Custom providers

The runtime resolves built-in provider names and aliases. To use another endpoint, choose an adapter with the same protocol and set its `baseURL` and `models`. For example, a local llama.cpp server might use this entry in your global configuration.

```json
{
  "providers": {
    "llamacpp": {
      "baseURL": "http://127.0.0.1:8080/v1",
      "models": ["my-local-model"]
    }
  }
}
```

A new name alone cannot define a protocol. The picker skips entries the runtime cannot resolve. Only use trusted endpoints because the server receives your prompt and any applicable credentials.

## Context windows

haxo keeps a small static table of context limits per provider/model family (Anthropic `claude-*` 200k, OpenAI `gpt-4o`/`gpt-5` 128k, `o*` 200k, codex `gpt-5` 200k, zai `glm-*` 128k, moonshot `kimi-k2` 128k / `moonshot-v1-Nk` = N×1000, ollama 32k, gateways 200k). Unknown models and `llamacpp/default` use the 200k fallback. This estimate drives [compaction](sessions.md#compaction). If your server has a smaller window, it can reject a request before automatic compaction starts.

## Next

- [Permissions](permissions.md) — how tool actions are gated.
- [Configuration](configuration.md) — the full config schema.
