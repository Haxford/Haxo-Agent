import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { generateText } from "ai"
import { codexModels, hostedModels, pickerModels } from "../src/providers/catalog.ts"
import { afterEach, describe, expect, test } from "bun:test"

import {
  APP_NAME,
  APP_URL,
  APP_VERSION,
  USER_AGENT,
  attributionHeaders,
  fetchOpenRouterCatalog,
  listKnownModels,
  installedLlamaModels,
  localModels,
  listKnownModelsAsync,
  parseModelSpec,
  refreshOpenRouterCatalog,
  resolveModel,
  verifyEndpoint,
  verifyProviderKey,
} from "../src/providers/index.ts"
import { VERSION as BANNER_VERSION } from "../src/tui/components/Banner.tsx"

/* -------------------------------------------------------------------------- */
/* Harness                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Obvious fakes. Nothing in this file may hold a real credential — these
 * strings are shaped like keys only so the code under test treats them as
 * non-empty.
 */
const FAKE_KEY = "test-key-not-a-real-credential"

const realFetch = globalThis.fetch

interface Call {
  url: string
  method: string
  headers: Record<string, string>
}

/** Record every fetch and answer with `status`, without touching the network. */
function stubFetch(status = 200, body: unknown = { data: [] }): Call[] {
  const calls: Call[] = []
  globalThis.fetch = (async (input: any, init?: any) => {
    const headers: Record<string, string> = {}
    for (const [k, v] of Object.entries(
      (init?.headers ?? {}) as Record<string, string>,
    )) {
      headers[k.toLowerCase()] = v
    }
    calls.push({
      url: String(input),
      method: String(init?.method ?? "GET"),
      headers,
    })
    return new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    })
  }) as unknown as typeof fetch
  return calls
}

afterEach(() => {
  globalThis.fetch = realFetch
})

/* -------------------------------------------------------------------------- */
/* Endpoint + auth-header shape, per provider                                  */
/* -------------------------------------------------------------------------- */

/**
 * The contract each provider's verification request must satisfy. A wrong
 * path or the wrong auth header is indistinguishable from a bad key in the
 * dialog ("the provider rejected the key"), so it is pinned here.
 */
const ENDPOINTS: Array<{
  provider: string
  url: string
  auth: [header: string, value: string]
  extra?: Record<string, string>
}> = [
  {
    provider: "anthropic",
    url: "https://api.anthropic.com/v1/models",
    auth: ["x-api-key", FAKE_KEY],
    extra: { "anthropic-version": "2023-06-01" },
  },
  {
    provider: "openai",
    url: "https://api.openai.com/v1/models",
    auth: ["authorization", `Bearer ${FAKE_KEY}`],
  },
  {
    provider: "openrouter",
    url: "https://openrouter.ai/api/v1/key",
    auth: ["authorization", `Bearer ${FAKE_KEY}`],
  },
  {
    provider: "zai",
    url: "https://api.z.ai/api/paas/v4/models",
    auth: ["authorization", `Bearer ${FAKE_KEY}`],
  },
  {
    provider: "moonshot",
    url: "https://api.moonshot.ai/v1/models",
    auth: ["authorization", `Bearer ${FAKE_KEY}`],
  },
  {
    provider: "opencode",
    url: "https://opencode.ai/zen/v1/models",
    auth: ["authorization", `Bearer ${FAKE_KEY}`],
  },
]

function lower(headers: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]),
  )
}

describe("verifyEndpoint: URL and auth header per provider", () => {
  for (const { provider, url, auth, extra } of ENDPOINTS) {
    test(`${provider} → ${url}`, () => {
      const endpoint = verifyEndpoint(provider, FAKE_KEY)
      expect(endpoint?.url).toBe(url)

      const headers = lower(endpoint?.headers ?? {})
      expect(headers[auth[0]]).toBe(auth[1])
      for (const [key, value] of Object.entries(extra ?? {})) {
        expect(headers[key.toLowerCase()]).toBe(value)
      }
    })
  }

  test("anthropic uses x-api-key, never a bearer token", () => {
    const headers = lower(verifyEndpoint("anthropic", FAKE_KEY)?.headers ?? {})
    expect(headers["authorization"]).toBeUndefined()
  })

  test("openrouter hits the key-info endpoint, not /models", () => {
    expect(verifyEndpoint("openrouter", FAKE_KEY)?.url).toBe(
      "https://openrouter.ai/api/v1/key",
    )
  })

  test("an alias resolves to its canonical provider's endpoint", () => {
    expect(verifyEndpoint("kimi", FAKE_KEY)?.url).toBe(
      "https://api.moonshot.ai/v1/models",
    )
  })

  test("a baseURL override replaces the default base", () => {
    expect(
      verifyEndpoint("openai", FAKE_KEY, "https://gateway.internal/v1")?.url,
    ).toBe("https://gateway.internal/v1/models")
  })

  test("a trailing slash on an override does not double up", () => {
    expect(
      verifyEndpoint("openai", FAKE_KEY, "https://gateway.internal/v1/")?.url,
    ).toBe("https://gateway.internal/v1/models")
  })

  test("an unknown provider with no base has no endpoint to check", () => {
    expect(verifyEndpoint("some-custom-gateway", FAKE_KEY)).toBeUndefined()
  })
})

/* -------------------------------------------------------------------------- */
/* llama.cpp: keyless local provider                                           */
/* -------------------------------------------------------------------------- */

test("the picker only offers configured IDs that have a runtime adapter", async () => {
  stubFetch()
  const providers = {
    moonshot: { apiKey: FAKE_KEY, models: ["my-model"] },
    unknown: { apiKey: FAKE_KEY, models: ["unsupported"] },
  }
  for (const models of [listKnownModels({ providers }), await listKnownModelsAsync({ providers })]) {
    expect(models).toContainEqual({ spec: "moonshot/my-model", available: true })
    expect(models.some((m) => m.spec.startsWith("unknown/"))).toBe(false)
  }
})

describe("llama.cpp: keyless local provider", () => {
  test("picker checks the chosen loopback server and skips a remote config override", async () => {
    const calls = stubFetch()
    const providers = {
      llamacpp: { baseURL: "http://127.0.0.1:18324/v1", models: ["configured"] },
      ollama: { baseURL: "https://untrusted.invalid/v1", models: ["configured"] },
    }
    const models = await listKnownModelsAsync({ providers })
    expect(calls.map((call) => call.url)).toEqual(["http://127.0.0.1:18324/health"])
    expect(models.find((m) => m.spec.startsWith("llamacpp/"))?.available).toBe(true)
    expect(models.find((m) => m.spec.startsWith("ollama/"))?.available).toBe(false)
  })

  test("verification probes /health, not /models, and carries no key", async () => {
    const calls = stubFetch(200)
    await expect(verifyProviderKey("llamacpp", "", "http://localhost:8080/v1")).resolves.toEqual({ ok: true })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe("http://localhost:8080/health")
    expect(calls[0]?.headers["authorization"]).toBeUndefined()
  })

  test("a baseURL override swaps the probed host, /v1 stripped", async () => {
    const calls = stubFetch(200)
    await verifyProviderKey("llamacpp", "", "http://box.internal:8080/v1")
    expect(calls[0]?.url).toBe("http://box.internal:8080/health")
  })

  test("a warming-up server (503) reads as not ready, with a hint", async () => {
    stubFetch(503)
    const result = await verifyProviderKey("llamacpp", "")
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.error).toMatch(/llama-server/)
  })

  test("an unreachable server is an error, never a throw", async () => {
    globalThis.fetch = (() => {
      throw new Error("ECONNREFUSED")
    }) as unknown as typeof fetch
    const result = await verifyProviderKey("llamacpp", "")
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.error).toMatch(/llama\.cpp/)
  })

  test("resolveModel builds without any credential", () => {
    expect(() => resolveModel("llamacpp/default", {})).not.toThrow()
  })
})

/* -------------------------------------------------------------------------- */
/* The request that actually goes out                                          */
/* -------------------------------------------------------------------------- */

describe("verifyProviderKey: the request on the wire", () => {
  for (const { provider, url, auth } of ENDPOINTS) {
    test(`${provider} issues one authenticated GET to ${url}`, async () => {
      const calls = stubFetch(200)

      await expect(verifyProviderKey(provider, FAKE_KEY)).resolves.toEqual({
        ok: true,
      })

      expect(calls).toHaveLength(1)
      expect(calls[0]?.url).toBe(url)
      expect(calls[0]?.method).toBe("GET")
      expect(calls[0]?.headers[auth[0]]).toBe(auth[1])
    })
  }

  test("openai is actually verified — a bad key is not silently accepted", async () => {
    const calls = stubFetch(401)
    const result = await verifyProviderKey("openai", FAKE_KEY)

    expect(calls).toHaveLength(1)
    expect(result.ok).toBe(false)
    expect(result.ok === false && result.error).toMatch(/rejected the key/)
  })

  test("a 403 reads as a rejection, not a transport failure", async () => {
    stubFetch(403)
    const result = await verifyProviderKey("anthropic", FAKE_KEY)
    expect(result.ok === false && result.error).toMatch(/HTTP 403/)
  })

  test("an unexpected status names the URL it came from", async () => {
    stubFetch(500)
    const result = await verifyProviderKey("moonshot", FAKE_KEY)
    expect(result.ok === false && result.error).toMatch(
      /HTTP 500.*api\.moonshot\.ai/,
    )
  })

  test("a network failure is reported, never thrown", async () => {
    globalThis.fetch = (() => {
      throw new Error("ECONNRESET")
    }) as unknown as typeof fetch

    const result = await verifyProviderKey("openai", FAKE_KEY)
    expect(result.ok === false && result.error).toMatch(/Network error/)
  })

  test("codex is trusted without any request", async () => {
    const calls = stubFetch(200)
    await expect(verifyProviderKey("codex", FAKE_KEY)).resolves.toEqual({
      ok: true,
    })
    expect(calls).toHaveLength(0)
  })

  test("an empty key is rejected before any request", async () => {
    const calls = stubFetch(200)
    const result = await verifyProviderKey("openai", "   ")
    expect(result.ok).toBe(false)
    expect(calls).toHaveLength(0)
  })
})

/* -------------------------------------------------------------------------- */
/* Attribution                                                                 */
/* -------------------------------------------------------------------------- */

describe("provider attribution", () => {
  test("openrouter is attributed by HTTP-Referer and X-Title", () => {
    expect(attributionHeaders("openrouter")).toEqual({
      "HTTP-Referer": "https://haxo.dev/haxo-agent",
      "X-Title": "Haxo-Agent",
    })
  })

  test("every other provider carries a versioned User-Agent with a URL", () => {
    for (const provider of ["anthropic", "openai", "zai", "moonshot", "ollama", "llamacpp"]) {
      expect(attributionHeaders(provider)).toEqual({
        "User-Agent": `Haxo-Agent/${APP_VERSION} (+${APP_URL})`,
      })
    }
    expect(USER_AGENT).toBe(`${APP_NAME}/${APP_VERSION} (+${APP_URL})`)
  })

  test("the returned object is a fresh copy callers may mutate", () => {
    const first = attributionHeaders("openrouter")
    first["X-Title"] = "mutated"
    expect(attributionHeaders("openrouter")["X-Title"]).toBe("Haxo-Agent")
  })

  test("verification requests are attributed too", async () => {
    const calls = stubFetch(200)
    await verifyProviderKey("openrouter", FAKE_KEY)
    expect(calls[0]?.headers["http-referer"]).toBe(APP_URL)
    expect(calls[0]?.headers["x-title"]).toBe(APP_NAME)

    calls.length = 0
    await verifyProviderKey("anthropic", FAKE_KEY)
    expect(calls[0]?.headers["user-agent"]).toBe(USER_AGENT)
    expect(calls[0]?.headers["http-referer"]).toBeUndefined()
  })

  test("the catalog fetch is attributed to the app", async () => {
    const calls = stubFetch(200, { data: [] })
    await refreshOpenRouterCatalog()

    expect(calls).toHaveLength(1)
    expect(calls[0]?.headers["http-referer"]).toBe(APP_URL)
    expect(calls[0]?.headers["x-title"]).toBe(APP_NAME)
  })

  test("the version is not duplicated out of step with the banner", async () => {
    const pkg = (await Bun.file("package.json").json()) as { version: string }
    expect(APP_VERSION).toBe(pkg.version)
    expect(BANNER_VERSION).toBe(APP_VERSION)
  })
})

/* -------------------------------------------------------------------------- */
/* Catalog refresh after /connect                                              */
/* -------------------------------------------------------------------------- */

describe("refreshOpenRouterCatalog", () => {
  const model = (id: string) => ({
    id,
    name: id,
    context_length: 128_000,
    supported_parameters: ["tools"],
  })

  test("bypasses the cache so a new key's models appear without a restart", async () => {
    const calls = stubFetch(200, { data: [model("vendor/before")] })

    const first = await fetchOpenRouterCatalog()
    expect(first.map((m) => m.spec)).toEqual(["openrouter/vendor/before"])
    expect(calls).toHaveLength(1)

    // A second read inside the TTL is served from cache — no request.
    await fetchOpenRouterCatalog()
    expect(calls).toHaveLength(1)

    // /connect saved a new key: the refresh must go back to the network.
    globalThis.fetch = realFetch
    const afterCalls = stubFetch(200, { data: [model("vendor/after")] })
    const refreshed = await refreshOpenRouterCatalog()

    expect(afterCalls).toHaveLength(1)
    expect(refreshed.map((m) => m.spec)).toEqual(["openrouter/vendor/after"])

    // …and the new list is what later cached reads return.
    expect((await fetchOpenRouterCatalog()).map((m) => m.spec)).toEqual([
      "openrouter/vendor/after",
    ])
    expect(afterCalls).toHaveLength(1)
  })

  test("a failed refresh is not cached", async () => {
    // The refresh clears the cache before it fetches, so a failure here
    // leaves nothing cached — the next read has to go back to the network.
    globalThis.fetch = (() => {
      throw new Error("offline")
    }) as unknown as typeof fetch
    expect(await refreshOpenRouterCatalog()).toEqual([])

    const calls = stubFetch(200, { data: [model("vendor/recovered")] })
    expect((await fetchOpenRouterCatalog()).map((m) => m.spec)).toEqual([
      "openrouter/vendor/recovered",
    ])
    expect(calls).toHaveLength(1)
  })
})

describe("model discovery", () => {
  test("desktop Llama uses the same router for discovery and inference, with a safe offline list", async () => {
    const dir = await mkdtemp(join(tmpdir(), "haxo-discovery-"))
    const keys = ["HOME", "LLAMA_ARG_PORT", "LLAMACPP_HOST", "LLAMA_CPP_BASE_URL", "LLAMACPP_MODEL"]
    const before = keys.map(key => process.env[key])
    try {
      for (const key of keys) delete process.env[key]
      process.env.HOME = dir
      const id = "local/LFM3-Omni-GGUF:Q8_0"
      const calls = stubFetch(200, { data: [{ id }, { id: "\x1b[2J" }, null] })
      await localModels("llamacpp", {})
      expect(calls[0]?.url).toBe("http://localhost:8080/v1/models")
      await Bun.write(join(dir, "Library/Application Support/Llama/models.ini"),
        "[" + id + "]\npath=private\n[bad\x1b]\n[*]\n")
      expect(await localModels("llamacpp", {})).toEqual([{ spec: "llamacpp/" + id, contextLength: undefined }])
      expect(calls[1]?.url).toBe("http://127.0.0.1:9931/v1/models")
      expect(calls[1]?.headers.authorization).toBeUndefined()
      expect(installedLlamaModels({})).toEqual([{ spec: "llamacpp/" + id, available: false }])
      const generation = stubFetch(400)
      await expect(generateText({ model: resolveModel("llamacpp/" + id), prompt: "hi", maxRetries: 0 })).rejects.toThrow()
      expect(generation[0]?.url).toBe("http://127.0.0.1:9931/v1/chat/completions")
      process.env.LLAMA_ARG_PORT = "9912"
      expect(installedLlamaModels({})).toEqual([])
      await localModels("llamacpp", {})
      expect(generation[1]?.url).toBe("http://127.0.0.1:9912/v1/models")
      process.env.LLAMACPP_HOST = "localhost:9123"
      await localModels("llamacpp", {})
      expect(generation[2]?.url).toBe("http://localhost:9123/v1/models")
    } finally {
      keys.forEach((key, index) => {
        if (before[index] === undefined) delete process.env[key]
        else process.env[key] = before[index]
      })
      await rm(dir, { recursive: true, force: true })
    }
  })

  test("local catalogs distinguish empty, unreachable and configured servers without forwarding keys", async () => {
    const calls = stubFetch(200, { models: [{ name: "one:latest" }, { model: "two" }, { name: " " }], data: [] })
    const providers = {
      ollama: { baseURL: "http://localhost:9988/v1/", apiKey: FAKE_KEY },
      llamacpp: { baseURL: "http://127.0.0.1:9999" },
    }
    expect((await localModels("ollama", { providers }))?.map(m => m.spec)).toEqual(["ollama/one:latest", "ollama/two"])
    expect(await localModels("llamacpp", { providers })).toEqual([])
    providers.llamacpp.baseURL = "https://untrusted.invalid/v1"
    expect(await localModels("llamacpp", { providers })).toBeUndefined()
    expect(calls.map(c => c.url)).toEqual(["http://localhost:9988/api/tags", "http://127.0.0.1:9999/v1/models"])
    expect(calls.some(c => !!c.headers.authorization)).toBe(false)
    stubFetch(503)
    expect(await localModels("ollama", { providers })).toBeUndefined()
  })

  test("account visibility, tool support and explicit IDs govern the picker", async () => {
    const dir = await mkdtemp(join(tmpdir(), "haxo-cache-"))
    const { CODEX_HOME, XDG_CACHE_HOME } = process.env
    process.env.CODEX_HOME = process.env.XDG_CACHE_HOME = dir
    try {
      await Bun.write(join(dir, "models_cache.json"), JSON.stringify({ models: [
        { slug: "listed", visibility: "list", context_window: 32000 },
        { slug: "hidden", visibility: "hide" }, { slug: "x\nbad", visibility: "list" },
      ] }))
      await Bun.write(join(dir, "opencode/models.json"), JSON.stringify({ openai: { models: {
        chat: { id: "chat", tool_call: true, limit: { context: 60000 } },
        legacy: { id: "legacy", tool_call: true, status: "deprecated" },
        image: { id: "image", tool_call: false },
      } } }))
      const known = ["codex/old", "openai/old", "openai/own"].map(spec => ({ spec, available: true }))
      const models = pickerModels(known, { codex: codexModels(), ...await hostedModels() },
        { providers: { openai: { models: ["own"] } } })
      expect(models.map(m => m.spec)).toEqual(["openai/own", "codex/listed", "openai/chat"])
      expect(models.map(m => m.contextLength)).toEqual([undefined, 32000, 60000])
      expect(models.every(m => m.available)).toBe(true)
      await Bun.write(join(dir, "models_cache.json"), "{")
      expect(codexModels()).toEqual([])
    } finally {
      if (CODEX_HOME === undefined) delete process.env.CODEX_HOME
      else process.env.CODEX_HOME = CODEX_HOME
      if (XDG_CACHE_HOME === undefined) delete process.env.XDG_CACHE_HOME
      else process.env.XDG_CACHE_HOME = XDG_CACHE_HOME
      await rm(dir, { recursive: true, force: true })
    }
  })
})
