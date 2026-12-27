import { readFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import type { HaxoConfig } from "../types/config.ts"
import { codexAuthPath } from "./auth.ts"
import { attributionHeaders } from "./attribution.ts"
import type { KnownModel } from "./index.ts"

export interface CatalogEntry {
  spec: string
  label?: string
  contextLength?: number
  rank?: number
  available?: boolean
}

export type Catalogs = Record<string, CatalogEntry[]>
export type LocalStatus = "checking" | "live" | "empty" | "offline"

function validID(id: unknown): id is string {
  return typeof id === "string" && /^[\w.:@+/-]{1,200}$/.test(id)
}

/** A Codex login has its own model list, separate from the API catalog. */
export function codexModels(): CatalogEntry[] {
  try {
    const file = join(dirname(codexAuthPath()), "models_cache.json")
    const { models } = JSON.parse(readFileSync(file, "utf8"))
    if (!Array.isArray(models)) return []
    return models.flatMap((m, rank) => {
      if (m?.visibility !== "list" || !validID(m.slug)) return []
      return [{ spec: "codex/" + m.slug, rank, contextLength: positive(m.context_window) }]
    })
  } catch {
    return []
  }
}

function positive(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined
}

const sources = { anthropic: "anthropic", openai: "openai", moonshot: "moonshotai", zai: "zai", opencode: "opencode" }

export async function hostedModels(refresh = false): Promise<Catalogs> {
  try {
    const cache = Bun.file(join(process.env.XDG_CACHE_HOME || join(homedir(), ".cache"), "opencode/models.json"))
    let data
    if (!refresh) {
      if (!cache.size || cache.size > 24_000_000) return {}
      data = await cache.json()
    } else {
      const res = await fetch("https://models.dev/api.json", {
        headers: attributionHeaders("models.dev"), redirect: "error", signal: AbortSignal.timeout(5000),
      })
      if (!res.ok) return {}
      data = await res.json()
    }
    const catalogs: Catalogs = {}
    for (const [provider, source] of Object.entries(sources)) {
      const models: CatalogEntry[] = []
      for (const m of Object.values<Record<string, unknown>>(data?.[source]?.models ?? {})) {
        if (!validID(m?.id) || m.tool_call !== true || m.status === "deprecated") continue
        const limit = m.limit as { context?: unknown } | undefined
        models.push({ spec: provider + "/" + m.id, contextLength: positive(limit?.context) })
      }
      if (models.length) catalogs[provider] = models
    }
    return catalogs
  } catch {
    return {}
  }
}

/** Discovery replaces bundled guesses. Explicitly configured IDs always survive. */
export function pickerModels(known: KnownModel[], catalogs: Catalogs, config: HaxoConfig) {
  const available = new Set(known.filter(m => m.available).map(m => m.spec.split("/")[0]))
  const models = new Map<string, KnownModel & CatalogEntry>()
  for (const entry of known) {
    const provider = entry.spec.split("/")[0]!
    const id = entry.spec.slice(provider.length + 1)
    const configured = config.providers?.[provider]?.models?.includes(id) ||
      (provider === "llamacpp" && process.env.LLAMACPP_MODEL?.trim() === id)
    if (configured || !catalogs[provider]?.length) {
      models.set(entry.spec, entry)
    }
  }
  for (const [provider, entries] of Object.entries(catalogs)) {
    const connected = provider === "llamacpp" || provider === "ollama" || available.has(provider)
    for (const entry of entries) models.set(entry.spec, { available: connected, ...entry })
  }
  return [...models.values()]
}
