# Quickstart

Install haxo, connect a model, finish a first task, and resume the session tomorrow.

## 1. Install

macOS or Linux, one command. The installer verifies the SHA-256 checksum and installs to `~/.local/bin` — make sure that directory is on your `PATH`.

```sh
curl -fsSL https://haxo.haxford.dev/install.sh | bash
```

## 2. Start in a project

Run `haxo` in the directory you want to work in. If the project has no model yet, the picker opens automatically.

1. **Choose a provider.** Type part of its name — `openrouter`, `ollama` — and press **Enter**.
2. **Connect if prompted.** Paste your API key and press **Enter** to save it to your global config. If haxo finds credentials for that provider already, this step is skipped. For a local model, start Ollama or llama.cpp first; haxo reads their model lists live.
3. **Choose a model.** Filter by name or ID and press **Enter**. Haxo remembers the model for this directory.

## 3. Finish a first task

Type a question or a task and press **Enter**. Haxo explores with its tools, shows what it is doing, and streams the answer. Try:

> Where does a request enter this project, and which test would you run first?

Everything that changes something passes the permission engine first. A proposed edit shows its diff and the scope it would run under; press `a` to allow once, `l` to allow matching calls this turn, or `Esc` to deny.

## 4. Come back tomorrow

```sh
haxo -c        # resume the most recent session in this directory
```

`/sessions` opens a picker for every session on disk. Sessions are append-only JSONL — forking a conversation is copying a file.

## Where to next

| You want to | Start with |
|---|---|
| Switch models or replace a key | [Providers](providers.md) · `/models`, `/connect` |
| Explore before editing | [Permissions and modes](permissions.md) · `--mode plan` |
| Teach it your release process | [Skills and extensions](extending.md) |
| Read what gets saved where | [Configuration](configuration.md) · [Security](security.md) |
