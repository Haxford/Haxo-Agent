<p align="center"><img src="docs/assets/logo-banner.svg" alt="haxo — a terminal coding agent" width="560"></p>

<p align="center"><strong>A terminal coding agent with per-project model selection and resumable sessions.</strong></p>

<p align="center">
  <a href="https://haxo.haxford.dev">Website</a> ·
  <a href="#install">Install</a> ·
  <a href="#first-run">First run</a> ·
  <a href="docs/providers.md">Providers</a> ·
  <a href="#documentation">Docs</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

![Haxo asking for approval before editing a file, with the proposed change and permission scope visible](docs/assets/terminal.svg)

Explore a codebase in **plan** mode, switch to **build** when you're ready to edit, and pick up the same conversation tomorrow with `haxo -c`. Choose a hosted model for one project and a local server for another. Haxo runs in the terminal as a single process.

## Install

macOS or Linux, one command. The installer checks the download's SHA-256 checksum and puts `haxo` in `~/.local/bin` — make sure that directory is on your `PATH`.

```sh
curl -fsSL https://haxo.haxford.dev/install.sh | bash
```

Review the [installer](install.sh) before running it, or [download a tarball](https://github.com/Haxford/Haxo-Agent/releases) yourself. Targets cover Linux (x64, arm64, musl) and macOS (x64 — including non-AVX2 `-baseline` builds — and arm64).

<details>
<summary>Build from source instead</summary>

Use [Bun](https://bun.sh) 1.2 or newer from the root of this checkout.

```sh
bun install --frozen-lockfile
bun run compile
./haxo
```

**Want the `haxo` command everywhere?** Run `bun run build` to compile and link this checkout at `~/.local/bin/haxo`. This replaces any existing file at that path. Make sure `~/.local/bin` is on your `PATH` and run `haxo --help` in a new terminal.

</details>

## First run

Run `haxo` in the directory you want to work in. If the project has no model yet, the picker opens automatically.

1. **Choose a provider.** Type part of its name, such as `openrouter`, and press **Enter**.
2. **Connect if prompted.** Paste your API key and press **Enter** to save. If Haxo finds credentials, it skips this step. For a local model, start Ollama or llama.cpp first.
3. **Choose a model.** Filter by name or ID and press **Enter**. Haxo remembers the model for this directory. Type `/` for commands or ask your first question.

**Already connected?** Open `/models` and type a model name. Press **Tab** to browse providers or **Shift+Tab** to cycle through connected ones. For local models, Haxo reads the list from Llama or Ollama. If you start the server after Haxo, press **Ctrl+R** in its model list.

Try *“Where does a request enter this project, and which test would you run first?”*

| When you want to… | Use |
| --- | --- |
| Explore before making edits | `haxo --mode plan` |
| Switch models or replace a key | `/models` or `/connect` |
| Return to a conversation | `haxo -c` for the latest, `/sessions` to search |
| Stream a result to stdout | `haxo -p "Summarize the staged diff"` |
| Interrupt a turn or close a menu | **Esc** |
| See shortcuts or quit | `/help` or `/exit` |

**What gets saved?** The picker writes the model ID to `.haxo/state.json`. Keys entered in setup go to your global config, normally `~/.config/haxo/haxo.json`, in plain text with owner-only permissions. Saving a key does not test it with the provider. You can also use [environment variables](docs/environment-variables.md).

Haxo runs with your user permissions. Review [tool permissions](docs/permissions.md) before enabling automatic actions. Even with local inference, startup can contact the public model catalog. See [security and network access](docs/security.md).

## Documentation

| | |
| --- | --- |
| **Getting started** | [Quickstart](docs/quickstart.md) |
| **Using Haxo** | [CLI and keyboard](docs/usage.md) · [Commands](docs/commands.md) · [Sessions](docs/sessions.md) · [Troubleshooting](docs/troubleshooting.md) |
| **Setting up a project** | [Providers](docs/providers.md) · [Configuration](docs/configuration.md) · [Tools](docs/tools.md) · [Skills and extensions](docs/extending.md) |
| **Working on Haxo** | [Architecture](docs/architecture.md) · [Decisions](docs/decisions/README.md) · [Session format](docs/session-format.md) · [Testing](docs/development/testing.md) |

[Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [Report a vulnerability](SECURITY.md) · [MIT license](LICENSE)

## Credits

Haxo is its own codebase, but its design leans on ideas from agents we respect:

- [Pi](https://pi.dev) by Mario Zechner — the bar for a minimal CLI and an honest, readable agent site.
- [oh-my-pi](https://github.com/can1357/oh-my-pi) — the searchable provider picker and model registry patterns.
- [OpenCode](https://github.com/anomalyco/opencode) — the action-first approval review and the Ollama discovery approach.
- [Vercel AI SDK](https://ai-sdk.dev) — the provider layer haxo is built on.
