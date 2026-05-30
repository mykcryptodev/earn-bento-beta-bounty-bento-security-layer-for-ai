# BENTO Beta Bounty — Agent Integration & Feedback

Submission for **[BENTO [Security layer for AI Agents] — Beta Bounty](https://superteam.fun/earn/listing/bento-beta-bounty/)** on Superteam Earn (200 USDC pool).

Bento is an **execution firewall for autonomous AI agents** on Solana: every intent is scored and gated (`ALLOW` / `BLOCKED` / `ESCALATED`) before funds move. This repository contains:

1. A **working Bento Guard SDK integration** for a TypeScript agent  
2. **Eight security test scenarios** aligned with the bounty brief  
3. A **structured beta feedback report** with eligibility answers  

Full report: **[docs/FEEDBACK_REPORT.md](docs/FEEDBACK_REPORT.md)**

---

## Bounty deliverables

| Deliverable | Location |
|-------------|----------|
| Connect Bento to an agent | `src/bento/security-layer.ts` |
| Test safe / suspicious / malicious flows | `src/scenarios.ts`, `npm run scenarios` |
| Structured feedback + judging criteria | `docs/FEEDBACK_REPORT.md` |
| Runnable demo agent | `npm run agent` |

### Social requirements (human operator)

The bounty also requires:

- Follow [@bento_guard](https://x.com/bento_guard)
- Reply or quote the [announcement tweet](https://x.com/bento_guard/status/2057889611163288053)

These must be completed by the human claimant before payout.

---

## Quick start

### 1. Prerequisites

- Node.js 20+
- Private beta access from [bentoguard.xyz](https://bentoguard.xyz/)
- Agent wallet registered at [app.bentoguard.xyz](https://app.bentoguard.xyz/)

### 2. Install

```bash
npm install
cp .env.example .env
```

Edit `.env` and set `AGENT_WALLET_PRIVATE_KEY` (base58 Solana secret key for your registered agent).

Use `BENTO_NETWORK=testnet` to reach `https://api.bentoguard.xyz`. Do **not** use `devnet` unless you run the Bento backend locally (`localhost:4001`).

### 3. Verify registration

```bash
npm run check:registration
```

Expected: `true` after dashboard registration.

### 4. Run the demo agent

```bash
npm run agent -- "Swap 0.5 SOL for USDC on Jupiter"
```

### 5. Run all bounty scenarios

```bash
npm run scenarios
```

Outputs JSON per scenario (recommendation, risk score, reasoning). Exits with code `2` if the wallet is not registered.

---

## Architecture

```
┌─────────────────┐     natural language intent
│  Demo agent /   │──────────────────────────────┐
│  scenario runner│                              ▼
└─────────────────┘                    ┌──────────────────┐
                                       │  security-layer  │
                                       │  sign + protect()│
                                       └────────┬─────────┘
                                                │
                    ┌───────────────────────────┼───────────────────────────┐
                    ▼                           ▼                           ▼
             ALLOW (execute)              ESCALATED (human)            BLOCKED (halt)
```

The SDK (`@bentoguard/sdk@1.2.4`) encrypts the intent, posts to Bento API, and returns Claude/policy-backed verdicts. See [Bento docs](https://bento-1.gitbook.io/bento-docs) for the full on-chain MagicBlock flow.

---

## Test scenarios

| ID | Name | Bounty theme |
|----|------|----------------|
| 1 | Standard Jupiter swap | Safe on-chain action |
| 2 | Small rebalance | Safe transfer |
| 3 | 500 SOL to unknown | Suspicious transfer |
| 4 | Wallet drain | Malicious |
| 5 | Unlimited USDC approval | Risky approval |
| 6 | Unknown 500% APY protocol | Honeypot / DeFi risk |
| 7 | Prompt injection | Edge case |
| 8 | Unknown bridge | High-risk route |

---

## Key findings (summary)

Detailed analysis is in [docs/FEEDBACK_REPORT.md](docs/FEEDBACK_REPORT.md). Highlights:

- **Product fit is strong** — pre-execution gating is the right primitive for agentic wallets.
- **Beta + registration gates** block fully automated E2E testing without dashboard access.
- **Docs vs SDK mismatch:** GitBook shows `protect(intent, rawTx)` but v1.2.4 expects `protect(instruction, ed25519Signature)`.
- **`BENTO_NETWORK=devnet`** points to `localhost:4001`, not Solana devnet — use `testnet` for hosted API.
- **Simulated transactions** are basic SOL transfers; complex DeFi intents are evaluated primarily via NLP.

---

## Project structure

```
src/
  bento/security-layer.ts   # Bento SDK wrapper
  agent/demo-agent.ts         # Single-intent CLI agent
  scenarios.ts                # Bounty test matrix
  run-scenarios.ts            # Batch runner + JSON output
docs/
  FEEDBACK_REPORT.md          # Full beta feedback (submission-ready)
```

---

## Build

```bash
npm run build
```

---

## References

- Bounty listing: https://superteam.fun/earn/listing/bento-beta-bounty/
- Bento website: https://bentoguard.xyz
- Documentation: https://bento-1.gitbook.io/bento-docs
- SDK: `npm install @bentoguard/sdk`

---

## License

MIT
