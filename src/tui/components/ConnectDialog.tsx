import { Box, Text, useInput } from "ink"
import React, { useMemo, useState } from "react"

import type { ProviderCatalogEntry } from "./ModelPicker.tsx"
import { Spinner } from "./Spinner.tsx"
import { railProps, theme } from "../theme.ts"

/**
 * Default base URLs for the built-in providers, used to pre-fill the optional
 * base URL field. Unknown providers start with an empty field.
 */
const DEFAULT_BASE_URL: Record<string, string> = {
  anthropic: "",
  openai: "",
  openrouter: "https://openrouter.ai/api/v1",
  zai: "https://api.z.ai/api/paas/v4",
  moonshot: "https://api.moonshot.ai/v1",
  opencode: "https://opencode.ai/zen/v1",
  codex: "https://chatgpt.com/backend-api/codex",
}

/** The result of a host-side key check, surfaced inline on failure. */
export type VerifyResult = { ok: true } | { ok: false; error: string }

/**
 * Mask a key for display: show asterisks. The real value lives in state only;
 * the render never echoes the secret. An empty key shows the placeholder.
 */
function maskKey(key: string): string {
  return key.length === 0 ? "" : "*".repeat(key.length)
}

/** Which form field is active. */
type Field = "key" | "baseURL"

/**
 * Providers that authenticate by being local: the daemon is the credential,
 * so the key field may stay empty (the wire still needs a placeholder token,
 * which the provider layer supplies).
 */
const KEYLESS = new Set(["ollama", "llamacpp"])

export interface ConnectDialogProps {
  /** Known providers with their current connection status. */
  providerCatalog: ProviderCatalogEntry[]
  /** Called when the key is accepted (after verification, when configured). */
  onConnect: (provider: string, apiKey: string, baseURL?: string) => void
  /**
   * Open straight into this provider's key form, skipping the chooser — used
   * when the user arrived from a specific dead end (an unavailable model, an
   * unconnected provider row). Must name a known provider; unknown values
   * fall back to the chooser.
   */
  initialProvider?: string
  /** Esc at the provider chooser, or the form's cancel, closes the dialog. */
  onCancel: () => void
  /**
   * Optional: verify the key with a live authenticated request before
   * accepting it. When provided, submitting the form enters a "verifying"
   * state; on failure the error is shown inline and the user can re-edit.
   * When omitted, the dialog saves without verifying (for unwired hosts/tests).
   */
  verifyProviderKey?: (
    provider: string,
    apiKey: string,
    baseURL?: string,
  ) => Promise<VerifyResult>
}

/**
 * /connect flow. Stages: a provider chooser ("provider"), a small form with a
 * masked key input and an editable base URL ("form"), and a transient
 * "verifying" state while a host-side key check runs.
 *
 * The component renders UI only; it calls `onConnect` with the entered values
 * once the key is accepted (verified, when a verifier is configured) and
 * closes. The host owns persistence, rerender, and the confirmation hint.
 */
export function ConnectDialog({
  providerCatalog,
  onConnect,
  onCancel,
  verifyProviderKey,
  initialProvider,
}: ConnectDialogProps): React.ReactElement {
  const known = providerCatalog.some((p) => p.name === initialProvider)
  const [stage, setStage] = useState<"provider" | "form">(
    initialProvider !== undefined && known ? "form" : "provider",
  )
  const [provider, setProvider] = useState<string>(
    initialProvider !== undefined && known ? initialProvider : "",
  )
  const [apiKey, setApiKey] = useState<string>("")
  const [baseURL, setBaseURL] = useState(() => DEFAULT_BASE_URL[provider] ?? "")
  const [field, setField] = useState<Field>("key")
  const [busy, setBusy] = useState<"verifying" | "saving">()
  const [error, setError] = useState<string>()
  const [canSaveOffline, setCanSaveOffline] = useState(false)
  const [cursor, setCursor] = useState(0)
  const rows = useMemo(() => [...providerCatalog].sort((a, b) =>
    Number(a.connected) - Number(b.connected) || a.name.localeCompare(b.name)
  ), [providerCatalog])
  const safeCursor = Math.max(0, Math.min(cursor, rows.length - 1))

  async function accept(offline = false) {
    const key = apiKey.trim()
    const url = baseURL.trim() || undefined
    setCanSaveOffline(false)
    if (!key && !KEYLESS.has(provider)) {
      setError("Paste an API key before saving.")
      return
    }
    if (url) {
      const parsed = URL.parse(url)
      if (!parsed || parsed.username || parsed.password || parsed.search || parsed.hash ||
          !(parsed.protocol === "https:" || (parsed.protocol === "http:" &&
            ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname)))) {
        setError("Use HTTPS or a local HTTP address without credentials or query parameters.")
        return
      }
    }
    setError(undefined)
    try {
      if (verifyProviderKey && !offline) {
        setBusy("verifying")
        const result = await verifyProviderKey(provider, key, url)
        if (!result.ok) {
          setError(key ? result.error.replaceAll(key, "•••") : result.error)
          setCanSaveOffline(true)
          return
        }
      }
      setBusy("saving")
      await onConnect(provider, key, url)
    } catch {
      setError("Could not save. Check the global config file and its permissions.")
    } finally {
      setBusy(undefined)
    }
  }

  useInput((input, key) => {
    if (busy) return

    if (key.escape) {
      if (stage === "form" && !known) {
        setStage("provider")
        setCanSaveOffline(false)
        setApiKey("")
        setBaseURL("")
        setField("key")
        setError(undefined)
      } else {
        onCancel()
      }
      return
    }

    if (stage === "provider") {
      if (rows.length === 0) return
      if (key.upArrow) {
        setCursor((c) => (c <= 0 ? rows.length - 1 : c - 1))
      } else if (key.downArrow) {
        setCursor((c) => (c >= rows.length - 1 ? 0 : c + 1))
      } else if (key.return) {
        const row = rows[safeCursor]
        if (row !== undefined) {
          setProvider(row.name)
          setBaseURL(DEFAULT_BASE_URL[row.name] ?? "")
          setStage("form")
          setField("key")
          setError(undefined)
        }
      }
      return
    }

    if (provider === "codex") return

    // --- form stage ---
    if (key.tab) {
      setField((f) => (f === "key" ? "baseURL" : "key"))
      return
    }
    if (key.return || (input === "s" && canSaveOffline)) {
      void accept(!key.return)
      return
    }
    setCanSaveOffline(false)
    if (key.backspace || key.delete) {
      setError(undefined)
      if (field === "key") setApiKey((k) => k.slice(0, -1))
      else setBaseURL((b) => b.slice(0, -1))
      return
    }
    // Any printable input clears a prior error — the user is editing.
    if (input && !key.ctrl && !key.meta && !key.tab && input.length > 0) {
      const printable = input.replace(/[^\x20-\x7e]/g, "")
      if (printable.length === 0) return
      if (error !== undefined) setError(undefined)
      if (field === "key") setApiKey((k) => k + printable)
      else setBaseURL((b) => b + printable)
    }
  })

  if (stage === "provider") {
    const footer = rows.length === 0
      ? "no providers known · esc to cancel"
      : `${rows.length} provider${rows.length === 1 ? "" : "s"} · enter select · esc back`
    return (
      <Box width="100%" flexDirection="column" {...railProps()} paddingLeft={1}>
        <Box>
          <Text bold>{"connect a provider"}</Text>
          <Box flexGrow={1} justifyContent="flex-end">
            <Text dimColor>{"esc"}</Text>
          </Box>
        </Box>
        {rows.length === 0 ? (
          <Text dimColor>{"no providers known"}</Text>
        ) : (
          <Box flexDirection="column" marginTop={1}>
            {rows.map((row, i) => {
              const selected = i === safeCursor
              return (
                <Box key={row.name} flexDirection="row" gap={1}>
                  <Text color={selected ? theme.accent : theme.muted}>
                    {selected ? "▸" : " "}
                  </Text>
                  <Text bold={selected} color={selected ? theme.accent : undefined}>
                    {row.name}
                  </Text>
                  {row.connected ? (
                    <Text dimColor color={theme.success}>{"connected"}</Text>
                  ) : null}
                </Box>
              )
            })}
          </Box>
        )}
        <Text dimColor>{footer}</Text>
      </Box>
    )
  }

  if (provider === "codex") {
    return (
      <Box width="100%" flexDirection="column" {...railProps()} paddingLeft={1}>
        <Text bold color={theme.accent}>Codex login</Text>
        <Text>Run codex login in another terminal, then restart haxo.</Text>
        <Text dimColor>esc back</Text>
      </Box>
    )
  }

  if (busy) {
    return (
      <Box flexDirection="column" {...railProps(theme.accent, false)} paddingLeft={1}>
        <Box gap={1}>
          <Spinner />
          <Text bold color={theme.accent}>{`${busy} ${provider}…`}</Text>
          <Box flexGrow={1} justifyContent="flex-end">
            <Text dimColor>{busy === "saving" ? "writing config" : "checking the key"}</Text>
          </Box>
        </Box>
      </Box>
    )
  }

  // --- form stage ---
  const keyDisplay = maskKey(apiKey)
  const keyPlaceholder = KEYLESS.has(provider) ? "optional for a local server" : "paste your API key"
  const urlPlaceholder = provider === "ollama" ? "OLLAMA_HOST or localhost:11434" :
    provider === "llamacpp" ? "auto-detect Llama or llama-server" : "default endpoint (optional)"
  return (
    <Box width="100%" flexDirection="column" {...railProps(error !== undefined ? theme.warning : undefined, false)} paddingLeft={1}>
      <Box>
        <Text bold>{`connect ${provider}`}</Text>
        <Box flexGrow={1} justifyContent="flex-end">
          <Text dimColor>{"esc"}</Text>
        </Box>
      </Box>
      <Box flexDirection="column" marginTop={1} gap={0}>
        <Box flexDirection="row" gap={1}>
          <Text bold color={field === "key" ? theme.accent : theme.muted}>{field === "key" ? "▸ key" : "  key"}</Text>
          <Text color={field === "key" ? theme.accent : undefined}>
            {keyDisplay.length > 0 ? keyDisplay : keyPlaceholder}
          </Text>
        </Box>
        <Box flexDirection="row" gap={1}>
          <Text bold color={field === "baseURL" ? theme.accent : theme.muted}>{field === "baseURL" ? "▸ url" : "  url"}</Text>
          <Text color={field === "baseURL" ? theme.accent : undefined} dimColor={baseURL.length === 0}>
            {baseURL.length > 0 ? baseURL : urlPlaceholder}
          </Text>
        </Box>
      </Box>
      {error !== undefined ? (
        <Box marginTop={1}>
          <Text color={theme.error}>{`✗ ${error}`}</Text>
        </Box>
      ) : null}
      <Text dimColor>{verifyProviderKey ? "Check before saving" : "Saves to global config · no live key check"}</Text>
      <Text dimColor>
        {canSaveOffline
          ? "enter retry · s save anyway · esc back"
          : "tab next field · enter save · esc back"}
      </Text>
    </Box>
  )
}
