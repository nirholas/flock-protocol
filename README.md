# Flock Protocol

Flock Protocol is a native Rust Solana program, with a TypeScript SDK, a CLI and a keeper bot, that turns a published methodology into an index token anyone can issue, redeem and rebalance. Issuance and redemption are in kind, rebalancing is a Dutch auction, and no manager or deployer can move the fund's assets.

It is an index cooperative on Solana: one program, many index tokens. Unaudited and not deployed to a public cluster yet (see [Status](#status)).

The beachhead products are two indexes:

| Index | Repo | What it holds |
|---|---|---|
| Flock DeFi Index (FDI) | [flock-defi-index](https://github.com/nirholas/flock-defi-index) | The Solana DeFi bluechips, liquidity-adjusted and capped |
| Flock Meme Index (FMI) | [flock-meme-index](https://github.com/nirholas/flock-meme-index) | The Solana memecoins that survive a hard safety and organic-volume screen |

This repository is the engine both of them run on.

## Why this design

Three decisions do most of the work.

**Issuance and redemption are in kind.** You deliver every component to mint, and receive every
component to redeem. The fund never sells anything to let somebody in or out, so it eats no
slippage, needs no liquid market for its own token, and can keep redemption open even while it is
paused. It always is: a pause stops issuance and bidding, never the exit.

**Backing is derived, not tracked.** How much of each component backs one index token is recomputed
from the vault balances after every state change, and deliveries round up while payouts round down.
The invariant `vault >= units * supply / 1e9` is therefore a consequence of the arithmetic rather
than an assertion that could be missed on a new code path.

**The manager cannot trade the fund.** There is no instruction for it. A rebalance is published as a
Dutch auction: the manager sets target units and reference prices behind a timelock, and outside
bidders trade against the fund at a premium that decays from favouring the fund to favouring them,
bounded by a NAV floor the proposal commits to. Price discovery is done by whoever shows up with
capital, not by the manager and not by an oracle.

## Layout

```
program/          the Solana program (native Rust, no framework), its tests, and the parity fixtures
packages/sdk/     @flock/sdk: PDAs, instruction builders, account decoding, index math, prices
apps/cli/         flock: create, inspect, issue, redeem, propose, bid
apps/keeper/      flock-keeper: accrues fees, closes expired auctions, bids the profitable ones
docs/             architecture, auctions, launching an index, integrating, trust model
scripts/deploy.mjs deploys the program and records the id and binary hash
```

## Getting started

```bash
pnpm install
pnpm program:test        # 24 tests: unit, lifecycle, adversarial, cross-language fixtures
pnpm -r build && pnpm -r test   # SDK, CLI and keeper
```

The program tests run against the real `flock_index.so` in a real SVM, with the real SPL token
program. Nothing in this repository is mocked.

Then, against any cluster:

```bash
pnpm deploy -- --cluster devnet
export FLOCK_PROGRAM_ID=$(jq -r .programId deployments/devnet.json)

flock create --name "My Index" --symbol MYI --weights <mint>=6000,<mint>=4000 --nav-per-token 100
flock issue <indexMint> 10
flock inspect <indexMint>
```

The deploy script builds the program itself, for the SBPF version a cluster will actually execute.
See [program/README.md](program/README.md) for why that is not the toolchain's default.

## Status

Unaudited, and not deployed to a public cluster. `deployments/` is empty for that reason and every
app reads the program id from an environment variable rather than a constant nobody can verify.
Read [docs/security.md](docs/security.md) before putting anything real in it.

It has been run end to end against a local validator, which is how the two bugs the unit tests
could not see were found: the first issuance quoted zero (units were derived from vaults that are
empty until somebody issues, rather than from the seed recipe), and the fee token account was
derived with its mint and owner the wrong way round. Both are fixed and both now have regression
tests. The lifecycle that run exercised, with real SPL mints and the deployed program:

```
create   ->  index mint, account, two components, sealed
issue    ->  pays 20.000000 of a 6-decimal component and 5.000000 of a 9-decimal one for 10 tokens
inspect  ->  supply 10.000000, units 2.000000 and 0.500000 per token
redeem   ->  returns 7.999996 and 1.999999 for 4 tokens
```

The last line is the streaming fee, visible in real numbers: 95 bps had been accruing while the
session ran, so four tokens redeemed for slightly less than four tokens' worth of the recipe.

## Reading order

1. [docs/architecture.md](docs/architecture.md) - the account, the invariant, the fees
2. [docs/auctions.md](docs/auctions.md) - how a rebalance actually clears, with a worked example
3. [docs/launching-an-index.md](docs/launching-an-index.md) - methodology to live token
4. [docs/integrating.md](docs/integrating.md) - the SDK
5. [docs/security.md](docs/security.md) - what a compromised key gets you

## FAQ

### What is Flock Protocol?

A Solana program (`flock_index`, native Rust, no Anchor) that holds a basket of SPL tokens in vaults and issues one index token against it. It ships with `@flock/sdk`, the `flock` CLI and `flock-keeper`. The two indexes built on it are the Flock DeFi Index and the Flock Meme Index, linked above.

### How do I issue or redeem an index token?

You deliver every component of the basket to issue and receive every component back to redeem, in the proportions the vaults currently hold. Nothing is sold, so there is no slippage and no need for a liquid market in the index token. With the CLI: `flock issue <indexMint> 10` and `flock redeem <indexMint> 4`. A quote in the SDK is `client.quoteIssue(snapshot, amount)`.

### Can the manager trade the fund's assets?

No. The program has no instruction for it. A manager can add components before the index is sealed, propose a rebalance behind a timelock, and pause. Fees are set by the governor, inside hard caps of 5% a year streaming and 1% each way for issue and redeem. See [docs/security.md](docs/security.md).

### How does rebalancing work?

The manager publishes target units and reference prices. After the `rebalanceDelay` (never under 300 seconds) a Dutch auction opens and the premium decays linearly between two bounds. Any bidder can fill, but a bid must take only a component held above target, pay in one held below its cap, and leave NAV at or above the floor the proposal committed to. See [docs/auctions.md](docs/auctions.md).

### Can I redeem while the index is paused?

Yes. A pause stops issuance and bidding. Redemption stays open, and only the governor can resume.

### Is it audited, and is it deployed?

No on both counts. The repository is unaudited and `deployments/` is empty; every app reads the program id from `FLOCK_PROGRAM_ID` or `--program-id`. The 24 program tests run the real compiled `flock_index.so` in a real SVM with the real SPL token program. Read [docs/security.md](docs/security.md) first.

### How do I run the tests?

`pnpm install`, then `pnpm program:test` for the program (needs the Solana `cargo build-sbf` toolchain) and `pnpm -r build && pnpm -r test` for the SDK, CLI and keeper. `FLOCK_LIVE=1 pnpm test` in `packages/sdk` also hits the live Jupiter price endpoints.

### What license is it under?

MIT, as declared in `Cargo.toml` and the package manifests. The repository does not yet contain a `LICENSE` file.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nirholas/flock-protocol&type=Date)](https://www.star-history.com/#nirholas/flock-protocol&Date)

<!-- nirholas:watermark -->

---

<p align="center">
  Built by <a href="https://github.com/nirholas"><b>nirholas</b></a> · <a href="https://x.com/nichxbt">@nichxbt</a> · <a href="https://github.com/nirholas">github.com/nirholas</a>
</p>

<!-- /nirholas:watermark -->
