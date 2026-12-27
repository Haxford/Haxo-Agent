import { describe, expect, test } from "bun:test"

import { saveGlobalProviderCredential, loadConfig } from "../src/config/index.ts"
import { loadProjectModel, saveProjectModel } from "../src/config/state.ts"

async function tmpdir(): Promise<string> {
  const dir = `${process.env["TMPDIR"] ?? "/tmp"}/haxo-state-${crypto.randomUUID()}`
  await Bun.write(`${dir}/.keep`, "")
  return dir
}

describe("model persistence", () => {
  test("saveProjectModel writes a state file loadProjectModel reads back", async () => {
    const dir = await tmpdir()
    await saveProjectModel(dir, "anthropic/claude-sonnet-5")
    expect(loadProjectModel(dir)).toBe("anthropic/claude-sonnet-5")
  })

  test("loadProjectModel returns undefined when no state file exists", async () => {
    const dir = await tmpdir()
    expect(loadProjectModel(dir)).toBeUndefined()
  })

  test("loadProjectModel returns undefined for a corrupt state file", async () => {
    const dir = await tmpdir()
    await Bun.write(`${dir}/.haxo/state.json`, "not json{")
    expect(loadProjectModel(dir)).toBeUndefined()
  })

  test("loadProjectModel returns undefined when model field is missing", async () => {
    const dir = await tmpdir()
    await Bun.write(`${dir}/.haxo/state.json`, JSON.stringify({ other: "field" }))
    expect(loadProjectModel(dir)).toBeUndefined()
  })

  test("loadProjectModel returns undefined for an empty model string", async () => {
    const dir = await tmpdir()
    await Bun.write(`${dir}/.haxo/state.json`, JSON.stringify({ model: "  " }))
    expect(loadProjectModel(dir)).toBeUndefined()
  })

  test("saveProjectModel overwrites a previous value", async () => {
    const dir = await tmpdir()
    await saveProjectModel(dir, "anthropic/claude-sonnet-5")
    await saveProjectModel(dir, "openai/gpt-5")
    expect(loadProjectModel(dir)).toBe("openai/gpt-5")
  })

  test("saveProjectModel creates the .haxo directory if missing", async () => {
    const dir = await tmpdir()
    // No .haxo dir yet — saveProjectModel must create it.
    await saveProjectModel(dir, "openrouter/z-ai/glm-5.2")
    expect(loadProjectModel(dir)).toBe("openrouter/z-ai/glm-5.2")
  })
})

test("provider saves preserve other settings, use a private file and refuse damaged config", async () => {
  const before = process.env.XDG_CONFIG_HOME
  const dir = await tmpdir()
  const file = dir + "/haxo/haxo.json"
  process.env.XDG_CONFIG_HOME = dir
  try {
    await Bun.write(file, JSON.stringify({ maxTurns: 7, providers: { openrouter: { models: ["demo"] } } }))
    await saveGlobalProviderCredential("openrouter", "dummy")
    const { config } = await loadConfig(dir)
    expect(config.maxTurns).toBe(7)
    expect(config.providers?.openrouter).toEqual({ models: ["demo"], apiKey: "dummy" })
    expect((await Bun.file(file).stat()).mode & 0o777).toBe(0o600)
    await Bun.write(file, "{broken")
    await expect(saveGlobalProviderCredential("openrouter", "dummy")).rejects.toThrow()
    expect(await Bun.file(file).text()).toBe("{broken")
  } finally {
    if (before === undefined) delete process.env.XDG_CONFIG_HOME
    else process.env.XDG_CONFIG_HOME = before
  }
})
