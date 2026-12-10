# AGENTS.md

Operating notes for AI coding agents (Claude Code, Codex, Cursor, Copilot and others) working in this repository. Everything here is derived from the files actually in the tree, so trust it over guesses, and update it when the facts change.

## What this repository is

Flock Protocol: a native Rust Solana program (`program/`, crate `flock-index`) that issues and redeems index tokens in kind and rebalances them by Dutch auction, plus a TypeScript SDK (`packages/sdk`, `@flock/sdk`), a CLI (`apps/cli`, `flock`) and a keeper (`apps/keeper`, `flock-keeper`). Unaudited, not deployed to a public cluster.

- Source: https://github.com/nirholas/flock-protocol
- Languages: Rust (program), TypeScript (SDK, CLI, keeper), pnpm workspace

## Repository layout

- `program/`: the Solana program, its tests (`program/tests`) and the cross-language parity fixtures
- `packages/sdk/`: PDAs, instruction builders, account decoder, index math, Jupiter price helpers
- `packages/bigint-buffer/`: pure JS replacement for the native `bigint-buffer` package (pnpm override)
- `apps/cli/`, `apps/keeper/`: operator tooling
- `docs/`: architecture, auctions, launching an index, integrating, trust model
- `scripts/deploy.mjs`: builds the program for the target cluster and records the program id
- `plugins/flock-protocol/`: Claude Code plugin and skill

## Setup

```bash
pnpm install
```

## Commands

| Task | Command |
|---|---|
| build SDK, CLI, keeper | `pnpm -r build` |
| test SDK, CLI, keeper | `pnpm -r test` |
| build and test the program (needs `cargo build-sbf`) | `pnpm program:test` |
| deploy to a cluster | `pnpm deploy -- --cluster devnet` |

Run the tests above before you consider a change finished. If a command fails on code you did not touch, say so in your report instead of silently skipping it.

## Rules specific to this repository

- `cargo test` loads the binary from `program/target/deploy`. The `program:*` scripts touch `program/src/lib.rs` first because `--arch` is not part of cargo-build-sbf's cache key. Tests run an SBPF v1 build, `scripts/deploy.mjs` builds v3.
- The Rust instruction builders and the SDK must stay byte-identical: `packages/sdk/test/parity.test.ts` compares them against a generated fixture. Change both sides together.
- The program must keep `vault >= units * supply / 1e9`: deliveries round up, payouts round down. Do not add an instruction that lets a manager or the deployer move vault assets.
- Program ids are read from `FLOCK_PROGRAM_ID`, `--program-id` or `deployments/<cluster>.json`. Never hardcode one.

## Conventions

- `.env` files are gitignored; never commit credentials, and read configuration from environment variables.
- Commit messages follow Conventional Commits (`type(scope): summary`), matching the existing history.
- Read the surrounding code before adding to it, and match its naming, file organisation and error-handling style.
- Keep `README.md` accurate: if a change alters behaviour, commands or configuration, update the docs in the same commit.
- Do not leave TODO comments, stub functions, placeholder data or commented-out code behind. Finish what you start or leave it out.
- Small, focused commits with a subject line that describes the change, not the act of committing.

## Where to raise things

- Bugs and feature requests: https://github.com/nirholas/flock-protocol/issues
- Questions and ideas: https://github.com/nirholas/flock-protocol/discussions
- Security issues: report privately at https://github.com/nirholas/flock-protocol/security/advisories/new, never in a public issue.
