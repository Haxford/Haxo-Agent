import { Box, Text, useInput, useStdout } from "ink"
import React, { useMemo, useState } from "react"

import type { LocalStatus } from "../../providers/catalog.ts"
import { formatCtx } from "../format.ts"
import { useTerminalSize } from "../hooks.ts"
import { theme } from "../theme.ts"

/** A single selectable model entry. */
export interface ModelOption {
  /** "provider/model" (model id may itself contain slashes). */
  spec: string
  available: boolean
  /** Display label shown instead of the raw spec tail when present. */
  label?: string
  /** Context window size in tokens, for the metadata line. */
  contextLength?: number
  rank?: number
  /** Prompt price per million tokens. */
  promptPricePerMtok?: number
  /** Completion price per million tokens. */
  completionPricePerMtok?: number
}

/** One known provider, surfaced in the /connect flow and the model picker's level-1. */
export interface ProviderCatalogEntry {
  localStatus?: LocalStatus
  /** Canonical provider name, e.g. "anthropic" or "openrouter". */
  name: string
  /** Whether a credential is resolvable for this provider right now. */
  connected: boolean
}

/** Accept either the rich entry shape or plain string[] until host wiring lands. */
export type ModelPickerModels = ModelOption[] | string[]

/** Normalize the union input to rich entries (strings default to available). */
export function normalizeModels(input: ModelPickerModels): ModelOption[] {
  if (input.length === 0) return []
  // Duck-type: a ModelOption entry is an object with a `spec` string field.
  if (typeof input[0] === "string") {
    return (input as string[]).map((spec) => ({ spec, available: true }))
  }
  return input as ModelOption[]
}

/** Provider portion of a spec (everything before the first slash). */
export function providerOf(spec: string): string {
  const slash = spec.indexOf("/")
  return slash <= 0 ? spec : spec.slice(0, slash)
}

/** Model portion of a spec (everything after the first slash). */
export function modelOf(spec: string): string {
  const slash = spec.indexOf("/")
  return slash <= 0 ? spec : spec.slice(slash + 1)
}

/**
 * Filter entries by a case-insensitive substring across spec + label. Returns
 * entries (not groups) in the same available-first, alphabetical order the
 * grouping would produce. Exported for unit testing.
 */
export function filterModels(models: ModelOption[], query: string): ModelOption[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  return models.filter(m => {
    const hay = (m.spec + " " + (m.label ?? "")).toLowerCase()
    return words.every(word => hay.includes(word))
  }).sort((a, b) => {
    if (a.available !== b.available) return a.available ? -1 : 1
    const rank = (a.rank ?? Infinity) - (b.rank ?? Infinity)
    return rank || (a.spec < b.spec ? -1 : a.spec > b.spec ? 1 : 0)
  })
}

/** Number of pages for a list of size `n` at `pageSize` rows per page (min 1). */
export function pageCount(n: number, pageSize: number): number {
  if (pageSize <= 0) return 1
  return Math.max(1, Math.ceil(n / pageSize))
}

/** The slice of a flat list for page `page` (0-based) at `pageSize`. */
export function paginate<T>(list: T[], page: number, pageSize: number): T[] {
  const start = page * pageSize
  if (start < 0 || start >= list.length) return []
  return list.slice(start, start + pageSize)
}

export interface ProviderGroup {
  provider: string
  entries: ModelOption[]
}

/**
 * Group entries by provider. Providers alphabetical; within a provider,
 * available entries first, then by spec. Exported for unit testing.
 */
export function groupModels(models: ModelOption[]): ProviderGroup[] {
  const byProvider = new Map<string, ModelOption[]>()
  for (const m of models) {
    const p = providerOf(m.spec)
    const list = byProvider.get(p)
    if (list) list.push(m)
    else byProvider.set(p, [m])
  }
  const groups = [...byProvider.entries()].map(([provider, entries]) => ({
    provider,
    entries: entries.sort((a, b) => {
      if (a.available !== b.available) return a.available ? -1 : 1
      return a.spec < b.spec ? -1 : a.spec > b.spec ? 1 : 0
    }),
  }))
  groups.sort((a, b) => (a.provider < b.provider ? -1 : a.provider > b.provider ? 1 : 0))
  return groups
}

/**
 * One row in the level-1 provider list. `connectable` means the host has a
 * `providerCatalog` entry for this provider; entries with no catalog row (e.g.
 * custom gateways) are still listed so the user can reach their models, just
 * without the "+ connect" affordance.
 */
export interface ProviderRow {
  /** Canonical provider name. */
  name: string
  /** Whether at least one of this provider's models is `available`. */
  connected: boolean
  /** Whether the provider is known to the host's catalog (has a connect flow). */
  connectable: boolean
  /** Count of models offered under this provider. */
  modelCount: number
}

/**
 * Whether a provider counts as "connected": it has at least one `available`
 * model in the list. Derived from the models prop so the picker never has to
 * trust a separate flag.
 */
export function providerConnected(
  provider: string,
  models: ModelOption[],
): boolean {
  return models.some(
    (m) => providerOf(m.spec) === provider && m.available,
  )
}

/**
 * Build the level-1 provider list from the flat model list plus an optional
 * host catalog. Connected providers come first (alphabetical); unconnected
 * catalog-known providers follow under the same alphabetical rule; the
 * trailing "+ connect a provider…" row is appended by the component, not here.
 *
 * Exported for unit testing.
 */
export function groupProviders(
  models: ModelOption[],
  catalog?: ProviderCatalogEntry[],
): ProviderRow[] {
  const names = new Set<string>()
  for (const m of models) names.add(providerOf(m.spec))
  if (catalog) for (const c of catalog) names.add(c.name)

  const catalogByName = new Map<string, ProviderCatalogEntry>()
  if (catalog) for (const c of catalog) catalogByName.set(c.name, c)

  const rows: ProviderRow[] = []
  for (const name of names) {
    const modelCount = models.filter((m) => providerOf(m.spec) === name).length
    rows.push({
      name,
      connected: providerConnected(name, models),
      connectable: catalogByName.has(name),
      modelCount,
    })
  }

  // Connected first (alphabetical), then unconnected (alphabetical).
  rows.sort((a, b) => {
    if (a.connected !== b.connected) return a.connected ? -1 : 1
    return a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  })
  return rows
}

/** Re-exported from `format.ts`, which Banner shares. */
export { formatCtx }

/** Format a per-million-token price: 0.15 -> "$0.15/M". */
export function formatPrice(p: number): string {
  return `$${p.toFixed(2)}/M`
}

/**
 * Right-aligned metadata string for an entry: "200k ctx · $0.15/M · $0.60/M",
 * or a ":free" badge when both prices are present and zero. Empty when no
 * metadata is available. Exported for unit testing.
 */
export function formatModelMeta(opt: ModelOption): string {
  const parts: string[] = []
  if (typeof opt.contextLength === "number" && opt.contextLength > 0) {
    parts.push(`${formatCtx(opt.contextLength)} ctx`)
  }
  const hasPrompt = typeof opt.promptPricePerMtok === "number"
  const hasCompletion = typeof opt.completionPricePerMtok === "number"
  if (hasPrompt && hasCompletion) {
    const p = opt.promptPricePerMtok!
    const c = opt.completionPricePerMtok!
    if (p === 0 && c === 0) {
      parts.push(":free")
    } else {
      parts.push(`${formatPrice(p)} · ${formatPrice(c)}`)
    }
  } else if (hasPrompt && opt.promptPricePerMtok === 0) {
    // Only prompt price known and it is free; surface the free badge.
    parts.push(":free")
  }
  return parts.join(" · ")
}

/** Display label for an entry: the rich label if present, else the spec tail. */
export function displayLabel(opt: ModelOption): string {
  if (opt.label !== undefined && opt.label.trim().length > 0) return opt.label
  return modelOf(opt.spec)
}

export interface ModelPickerProps {
  models: ModelPickerModels
  current: string
  onSelect: (spec: string) => void
  onCancel: () => void
  /** Optional host catalog of known providers, driving the level-1 connect rows. */
  providerCatalog?: ProviderCatalogEntry[]
  /**
   * Open straight at this provider's model list (level 2) — the guided first
   * run lands here right after connecting. Unknown names fall back to level 1.
   */
  initialProvider?: string
  onRefresh?: (provider?: string) => void
  /**
   * Called when the user selects the "+ connect a provider…" row in level 1.
   * The host owns persistence and rerender. Optional so unwired hosts keep the
   * row hidden.
   */
  onProviderConnect?: (provider: string) => void
}

/** Title of the level-1 "+ connect" sentinel row. */
const CONNECT_ROW = "+ connect a provider…"

/**
 * Two-level model picker. Level 1 lists providers derived from the models
 * prop, showing connection status (connected = any available model). Only
 * connected providers are selectable normally; unconnected providers are
 * dimmed at the bottom. A trailing "+ connect a provider…" row, when a host
 * wired `onProviderConnect`, triggers the connect flow. Level 2 is the
 * existing per-provider model list with pagination, live filter, and metadata.
 *
 * Esc goes back one level from level 2, or closes the picker from level 1.
 */
export function ModelPicker({
  models,
  current,
  onSelect,
  onCancel,
  providerCatalog,
  onProviderConnect,
  initialProvider,
  onRefresh,
}: ModelPickerProps): React.ReactElement {
  const { columns, rows } = useTerminalSize(useStdout().stdout)
  const width = Math.min(92, columns > 64 ? columns - 6 : columns)
  const pageSize = Math.min(12, Math.max(2, rows - 16))
  const all = useMemo(() => normalizeModels(models), [models])
  const providers = useMemo(() => groupProviders(all, providerCatalog), [all, providerCatalog])
  // The guided first run opens the picker straight at the provider that was
  // just connected, so the flow is provider -> key -> model in one pass.
  const [provider, setProvider] = useState<string | undefined>(() => {
    if (initialProvider === "*") return "*"
    if (initialProvider === undefined || !providerCatalog?.some((p) => p.name === initialProvider))
      return undefined
    return initialProvider
  })
  const [query, setQuery] = useState("")
  const [cursor, setCursor] = useState(0)

  const global = provider === "*"
  const localState = (name: string) => providerCatalog?.find(entry => entry.name === name)?.localStatus
  const status = provider ? localState(provider) : undefined
  const rail = !!provider && !!onRefresh && width >= 78 && rows >= 28
  const connected = providers.filter(row => row.connected)
  const codexCache = provider === "codex" && all.some(m => m.spec.startsWith("codex/") && m.rank !== undefined)
  const source = status ?? (codexCache ? "Codex cache" : "")
  const matches = useMemo<Array<ProviderRow | ModelOption | typeof CONNECT_ROW>>(() => {
    if (global) {
      const results = filterModels(all, query)
      if (query || !current) return results
      const active = providerOf(current)
      return results.sort((a, b) =>
        Number(b.available) - Number(a.available) ||
        Number(b.spec === current) - Number(a.spec === current) ||
        Number(providerOf(b.spec) === active) - Number(providerOf(a.spec) === active))
    }
    if (provider !== undefined) {
      return filterModels(all.filter(m => providerOf(m.spec) === provider), query)
    }
    const needle = query.trim().toLowerCase()
    const filtered = providers.filter(row => row.name.toLowerCase().includes(needle))
    if (needle && !filtered.length) return filterModels(all, query)
    return onProviderConnect && current && filtered.length ? [...filtered, CONNECT_ROW] : filtered
  }, [all, providers, provider, query, current, onProviderConnect])

  const index = Math.max(0, Math.min(cursor, matches.length - 1))
  const page = Math.floor(index / pageSize)
  const pages = pageCount(matches.length, pageSize)
  const visible = paginate(matches, page, pageSize)
  const selected = matches[index]
  const firstRun = !current && !!onProviderConnect
  const title = global ? "All models" : provider === undefined
    ? firstRun ? "01  Choose a provider" : "switch model"
    : (firstRun && !status ? "02  " : "") + provider + " · models"
  let action = "edit search"
  if (selected === CONNECT_ROW) action = "enter setup"
  else if (selected && "spec" in selected) action = selected.available ? "enter use" : localState(providerOf(selected.spec)) ? "enter retry" : "enter setup"
  else if (selected) action = selected.connected || localState(selected.name) ? "enter models" : "enter setup"

  function changeLevel(name?: string) {
    setProvider(name)
    setQuery("")
    setCursor(0)
  }

  useInput((input, key) => {
    if (key.ctrl && input === "r") {
      onRefresh?.(provider)
    } else if (key.ctrl && input === "u") {
      changeLevel(provider)
    } else if (key.tab && key.shift && connected.length) {
      const choices = ["*", ...connected.map(p => p.name)]
      changeLevel(choices[(choices.indexOf(provider ?? "*") + 1) % choices.length])
    } else if (key.tab) {
      changeLevel(provider === undefined ? "*" : undefined)
    } else if (key.escape) {
      if (query && global) changeLevel(provider)
      else if (provider !== undefined && !global) changeLevel()
      else onCancel()
    } else if (key.upArrow || key.downArrow) {
      if (matches.length) setCursor((index + (key.upArrow ? -1 : 1) + matches.length) % matches.length)
    } else if (key.leftArrow || key.pageUp || key.rightArrow || key.pageDown) {
      const step = key.leftArrow || key.pageUp ? -1 : 1
      setCursor(((page + step + pages) % pages) * pageSize)
    } else if (key.return) {
      if (selected === undefined) return
      if (selected === CONNECT_ROW) onProviderConnect?.("__connect__")
      else if ("spec" in selected) {
        if (!selected.available && localState(providerOf(selected.spec))) { onRefresh?.(providerOf(selected.spec)); return }
        if (selected.available) {
          onSelect(selected.spec)
        } else {
          // An unavailable model is not a dead end: Enter routes to its
          // provider's connect flow, the same path the chooser offers. pi
          // calls this /login, opencode /connect — selecting what you cannot
          // yet use must lead to setup, not silence.
          onProviderConnect?.(selected.spec.slice(0, selected.spec.indexOf("/")))
        }
      } else if (selected.connected || localState(selected.name)) changeLevel(selected.name)
      else if (selected.connectable) onProviderConnect?.(selected.name)
    } else if (key.backspace || key.delete) {
      setQuery(q => Array.from(q).slice(0, -1).join(""))
      setCursor(0)
    } else if (input && !key.ctrl && !key.meta && !input.startsWith("\x1b")) {
      setQuery(q => q + input.replace(/\p{Cc}/gu, ""))
      setCursor(0)
    }
  })

  const detail = selected && typeof selected !== "string" && "spec" in selected ? selected : undefined
  const compact = rows < 22 || width < 54
  return (
    <Box width="100%" justifyContent="center">
      <Box width={width} flexDirection="column" borderStyle="round" borderColor={theme.model} paddingX={1}>
        <Box gap={1}>
          <Text color={theme.model} bold>◆</Text>
          <Box flexGrow={1} flexBasis={0}>
            <Text color={theme.model} bold wrap="truncate-end">{title}</Text>
          </Box>
          {!!source && <Text color={status === "offline" ? theme.warning : theme.success}>{source}</Text>}
          <Text color={theme.accent}>{selected ? index + 1 : 0}/{matches.length}{pages > 1 ? " · page " + (page + 1) + "/" + pages : ""}</Text>
        </Box>
        <Box gap={1} marginBottom={compact ? 0 : 1}>
          <Text color={theme.accent}>search</Text>
          <Box flexGrow={1} flexBasis={0}>
            <Text wrap="truncate-start" color={query ? undefined : theme.muted}>
              {query || (provider === undefined ? "provider or model ID" : "model or ID")}
              {query && <Text color={theme.accent}>▏</Text>}
            </Text>
          </Box>
          {onRefresh && !compact && <Text color={theme.muted}>ctrl+r refresh</Text>}
        </Box>
        <Box>
        {rail && <Box flexDirection="column" width={19} marginRight={1} flexShrink={0}>
          <Text bold color={global ? theme.accent : theme.muted}>{global ? "◆ " : "  "}All models</Text>
          {connected.slice(0, pageSize - 2).map(row => (
            <Text key={row.name} color={provider === row.name ? theme.accent : theme.muted} bold={provider === row.name}>
              {provider === row.name ? "◆ " : "  "}{row.name}  {row.modelCount}
            </Text>
          ))}
          <Text color={theme.muted}>  ─────────────</Text>
          <Text color={theme.model}>  ⇧ tab  next</Text>
        </Box>}
        <Box flexGrow={1} flexBasis={0} flexDirection="column">
        {!visible.length && status && !query ? (
          <Text color={theme.warning}>{status === "checking" ? "Looking for local models…" :
            status === "empty" ? "No models installed. Add one on the server and press ctrl+r." :
            "Server unavailable. Start it and press ctrl+r. Use /connect to edit the host."}</Text>
        ) : !visible.length && (
          <Text color={theme.warning} wrap="truncate-end">
            {provider === undefined ? "no providers or models" : "no matches"} · ctrl+u clear · tab browse
          </Text>
        )}
        {visible.map(row => {
          const active = row === selected
          let label: string
          let isCurrent = false
          let meta = ""
          if (row === CONNECT_ROW) label = CONNECT_ROW
          else if ("spec" in row) {
            label = displayLabel(row)
            isCurrent = row.spec === current
            meta = row.available ? formatModelMeta(row) : localState(providerOf(row.spec)) ?? "needs setup"
            if (global || !provider) meta = providerOf(row.spec) + (row.available ? "" : " · " + (localState(providerOf(row.spec)) ?? "setup"))
            const gguf = /^llamacpp\/(?:[^/]+\/)?([^/]+)-GGUF:([\w.-]+)$/i.exec(row.spec)
            if (gguf) {
              label = gguf[1]!
              meta = [gguf[2], meta].filter(Boolean).join(" · ")
            }
            if (meta.length > width - (rail ? 50 : 23)) meta = meta.split(" · ")[0] ?? ""
          } else {
            label = row.name
            isCurrent = row.name === providerOf(current)
            if (localState(row.name)) meta = localState(row.name) === "live" ? "live · " + row.modelCount + " models" : localState(row.name)!
            else if (row.connected) meta = row.modelCount + (row.modelCount === 1 ? " model" : " models")
            else if (row.name === "ollama" || row.name === "llamacpp") meta = "local server"
            else if (row.name === "codex") meta = "Codex login"
            else meta = "API key"
          }
          return (
            <Box key={row === CONNECT_ROW ? row : "spec" in row ? row.spec : row.name}
              backgroundColor={active ? theme.selectedBg : undefined} gap={1} paddingRight={1}>
              <Text color={active ? theme.selectedFg : theme.accent}>{active ? " ▸" : "  "}{isCurrent ? " ●" : "  "}</Text>
              <Box flexGrow={1} flexBasis={0}>
                <Text bold={active} color={active ? theme.selectedFg : undefined} wrap="truncate-end">
                  {label.replace(/\s+/g, " ")}
                </Text>
              </Box>
              {!!meta && <Text color={active ? theme.selectedFg : theme.muted} wrap="truncate-end">{meta}</Text>}
            </Box>
          )
        })}
        </Box>
        </Box>
        {!compact && (
          <Box marginTop={1}>
            <Text color={theme.accent} wrap="truncate-middle">
              {status === "offline" && detail ? "Start the server and press ctrl+r  ·  " + detail.spec : detail ? [detail.spec, global && formatModelMeta(detail)].filter(Boolean).join(" · ") :
                query ? "ctrl+u clear search" : "Type a name or ID to filter"}
            </Text>
          </Box>
        )}
        <Text color={theme.muted} wrap="truncate-end">
          {width >= 64 && "↑↓ move  "}{pages > 1 && "←→ page  "}{action}{"  "}
          {provider ? "tab providers" : "tab all models"}{"  "}{global ? "esc close" : provider ? "esc back" : firstRun ? "esc skip" : "esc back"}
        </Text>
      </Box>
    </Box>
  )
}
