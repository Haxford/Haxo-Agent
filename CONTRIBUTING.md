# Contributing to Haxo

Issues and pull requests are welcome. This page covers setup, the checks a change must pass, and how a change is documented.

[`AGENTS.md`](AGENTS.md) is the convention contract and stays the authority on rules. It is not repeated here.

## Setup

Requires [Bun](https://bun.sh) 1.2 or newer.

```bash
git clone https://github.com/Haxford/Haxo-Agent.git
cd Haxo-Agent
bun install --frozen-lockfile
bun run dev                          # open the local CLI
```

## Checks

Run these from the repository root:

```bash
bun test                              # the whole suite
bun test tests/permission.test.ts     # one file
bun test -t "compound"                # tests whose name matches a regular expression
bun run typecheck                     # tsc --noEmit; must pass before any change is complete
bun run compile                       # build the standalone ./haxo binary
```

`bun run typecheck` must pass with no errors. A change that adds a dependency also lists the dependency and the reason for it in its description, as `AGENTS.md` rule 2 requires.

Tests live in `tests/`, one file per area, and use `bun test`. [Testing](docs/development/testing.md) explains how the suite is organized and how to keep a test isolated from your own configuration.

## Boundaries

`AGENTS.md` assigns every source directory to an owner and freezes `src/types/`. A change that needs a frozen contract changed describes the needed change in its description instead of editing the contract.

## Documenting a change

- Update the relevant [guide](README.md#documentation) and the [changelog](CHANGELOG.md#unreleased) for user-visible changes.
- Record agreed architecture decisions in [docs/decisions](docs/decisions/README.md).
- Keep personal setup, task queues and working handovers outside the public source tree. Use the pull request for review notes and test evidence.

## Describing a change

A useful description lets a reviewer reproduce the result without asking. It names:

- the files changed and the reason for the change,
- the checks run and their results,
- what was not tested.

## Tests and live models

Tests must pass without a network connection or a paid model call. Use a fake provider, an injected `fetch`, or a temporary directory for anything a test reads or writes. See [Security](docs/security.md) before running haxo in `auto` mode against an unfamiliar checkout.

## Reporting a security issue

Do not open a public issue for a vulnerability. [SECURITY.md](SECURITY.md) explains how to report one privately.
