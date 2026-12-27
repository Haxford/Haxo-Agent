# Commands

Type `/` to see the twelve built-in commands and any [extension commands](extending.md). Use the arrow keys to move, Enter to select and Esc to dismiss.

## Slash command reference

| Command | Description | Takes an argument |
|---|---|---|
| `/help` | Show in-app command and keybinding help. | No. |
| `/models` | Search models across providers. `/model` is an alias. | No. |
| `/skills` | List the loaded skills and where each came from. | No. |
| `/agents` | List the named agents you can run with `--agent`. | No. |
| `/connect` | Connect or re-key a provider without leaving the TUI. | No. |
| `/sessions` | Open the session picker for this project. | No. |
| `/compact` | Compact the conversation now. See [Sessions → compaction](sessions.md#compaction). | No. |
| `/init` | Analyze the codebase and create/improve `AGENTS.md`. | No (sends a canned prompt). |
| `/mode [build\|auto\|plan]` | Show the three modes or select one by name. | Optional. |
| `/clear` | Start a fresh session. | No. |
| `/reload` | Rescan skills, extensions, and themes. See [Extending](extending.md#5-reload). | No. |
| `/exit` | Quit haxo. | No. |

The menu stays visible after you finish typing a command. For example, type `/mode` to inspect each choice or `/mode plan` to select plan mode directly.

Unknown commands (anything not in the table and not registered by an extension) open the help panel and emit a notice.

## Autocomplete

- Type `/` to browse six commands at a time. Use `↑` and `↓` to move the highlight. Type more letters to narrow the list. If no prefix matches, `/hlp` still finds `/help`.
- `Tab` fills in the highlighted command without running it.
- `Enter` opens a highlighted menu directly for `/help`, `/models`, `/sessions`, `/connect`, `/skills` and `/agents`. For other suggestions it fills the command in first. For example, `/e` then `Enter` fills in `/exit`. Press `Enter` again to quit.
- `Esc` keeps your text and closes the suggestions. Editing the text brings them back.

### Model picker

Type to filter the list. A dot marks the active model. **Enter** selects the highlighted entry or opens setup for a hosted provider that needs credentials. Haxo remembers the model in this project. Local providers open their list even when offline.

| Key | Action |
|---|---|
| Tab | Switch between all models and the provider list. |
| Shift+Tab | Cycle connected providers and all models. |
| ← / → | Move between pages. |
| Ctrl+U | Clear the filter. |
| Ctrl+R | [Refresh catalogs](providers.md#model-picker). |
| Esc | Clear a global search, return from a provider to the list, or close. |

## Keybindings

| Key | Action |
|---|---|
| `Enter` | Send the prompt, or run the current slash command; with the slash popup open it selects instead of sending. |
| `Esc` | Deny a pending permission request; back the model picker out one level; close any open overlay; dismiss the slash popup; abort the running turn once no picker or overlay is open. |
| `Tab` | Complete the highlighted command without running it; otherwise cycle permission mode — only when the composer is empty, idle, and no overlay is open. |
| `↑` / `↓` | Navigate prompt history in the composer, or a picker list when an overlay is open. |
| `a` / `l` / `d` | Allow once, allow matching actions during this turn, or deny. |
| `ctrl+o` | Expand or collapse tool output, or the pending change preview during approval. |
| `ctrl+c` | Interrupt the run; pressed twice in a row when idle, quit. |

`Esc` has a strict precedence: a pending permission dialog is modal and consumes `Esc` as a denial first, and the `/connect` dialog is modal too. The model picker backs out one level at a time — from the model list to the provider list, then closed — and any other open overlay (help, sessions picker, listing) closes before `Esc` can abort a running turn. With nothing open and a turn running, `Esc` aborts the turn.

`ctrl+c` outranks everything, including a pending permission dialog. When the composer is idle it arms an exit confirmation — the second press quits; any other key cancels it.

## Permission dialog

When a tool action lands on `ask` in `build` mode, a dialog renders inline above the composer with the tool name, subject, and a preview of the arguments. Press:

- `a` — allow this one request.
- `l` — allow requests matching the displayed scope through the end of this turn.
- `d` — deny the request.
- `Esc` — deny.

For edits the dialog previews the requested removals and additions. A write shows the proposed file contents. **Ctrl+O** expands the first six lines to a maximum of 40. A partial preview leaves some content unseen. Deny if you need a smaller change to review. See [approval scope](permissions.md#approval-scope).

## Next

- [Usage](usage.md) - the CLI flags and interactive-mode behavior behind these commands.
- [Permissions](permissions.md) - the three modes and rule syntax.
- [Sessions](sessions.md) - `/sessions`, `/compact`, and `/clear` in detail.
