# Bento Guard — Beta Feedback Report

**Bounty:** [BENTO Security layer for AI Agents — Beta Bounty](https://superteam.fun/earn/listing/bento-beta-bounty/)  
**Submission repo:** `earn-bento-beta-bounty-bento-security-layer-for-ai`  
**SDK version tested:** `@bentoguard/sdk@1.2.4`  
**API base:** `https://api.bentoguard.xyz` (testnet)  
**Date:** 2026-05-30

---

## Executive summary

Bento addresses a real and urgent gap: **autonomous agents can move funds faster than humans can review**. The product vision (pre-execution firewall, encrypted intents, on-chain audit, human-in-the-loop) is compelling and well articulated in docs and on [bentoguard.xyz](https://bentoguard.xyz/).

This submission connects Bento to a minimal TypeScript agent (`src/bento/security-layer.ts`), defines eight bounty-aligned test scenarios (`src/scenarios.ts`), and documents live API/SDK behavior. **Live verdict testing requires a wallet registered at [app.bentoguard.xyz](https://app.bentoguard.xyz)** after private beta access; unregistered wallets receive a clear `404 Agent not found` from the API.

---

## 1. First impression

**Positive**

- Positioning is immediately clear: “execution firewall for AI agents,” not another wallet or generic WAF.
- Marketing site explains the four-stage pipeline (wrap → policy → AI → settle/escalate) better than most early-stage infra products.
- `npx @bentoguard/sdk` and npm package lower the barrier for developers.
- Error messages for unregistered agents point directly to the dashboard URL.

**Friction**

- Beta is gated behind “Request access” on both [bentoguard.xyz](https://bentoguard.xyz/) and [app.bentoguard.xyz](https://app.bentoguard.xyz/) with no public ETA or self-serve signup — this blocked end-to-end verdict testing in an automated environment.
- GitBook quickstart still documents `protect(intent, rawUnsignedTx)` while SDK `1.2.4` exports `protect(instruction, ed25519Signature)` — first integration attempt will fail if developers copy docs verbatim.

---

## 2. Onboarding process

| Step | Experience | Notes |
|------|------------|-------|
| Request beta | Form on website | No confirmation email observed in this environment |
| Install SDK | `npm install @bentoguard/sdk` | Smooth; postinstall banner is friendly |
| Register agent | app.bentoguard.xyz | **Blocked** without beta approval |
| Configure `.env` | `AGENT_WALLET_PRIVATE_KEY` | Docs also mention `AGENT_PRIVATE_KEY`; SDK accepts both |
| Verify registration | `verifyRegistration()` | Returns `false` for unknown wallet; clear 404 on protect |
| First protect call | Off-chain flow by default | ~1–6s round-trip to API when registered (per SDK sample) |

**Recommendation:** Ship a “sandbox mode” API key or documented test agent wallet so bounty testers and CI can run scenarios without manual beta approval.

---

## 3. Connecting Bento to an agent

### Integration approach (this repo)

```
Agent intent (natural language)
        ↓
sign instruction with agent Ed25519 key
        ↓
protect(instruction, signature)  ← @bentoguard/sdk
        ↓
ALLOW → agent may broadcast tx
ESCALATED → poll dashboard / webhook
BLOCKED → halt (SDK throws HIGH_RISK_DETECTED)
```

Implementation: `src/bento/security-layer.ts`  
Demo CLI agent: `npm run agent -- "Swap 0.5 SOL for USDC"`  
Full scenario suite: `npm run scenarios`

### SDK behavior discovered (v1.2.4)

1. **Off-chain path is hardcoded on** (`USE_OFFCHAIN = true` in `BentoGuardClient.protect`). The full on-chain MagicBlock co-signing flow exists (`onchainProtect`) but is not the default — docs emphasize on-chain verification; consider making the path configurable via env.
2. **Local tx simulation is simplistic:** `parseInstruction()` regex-parses SOL amounts and pubkeys, then builds a `SystemProgram.transfer`. Intents like “Swap on Jupiter” or “Approve unlimited USDC” are **not** translated into realistic program instructions — evaluation relies heavily on LLM/policy over the prompt + coarse tx shape.
3. **Network naming:** `BENTO_NETWORK=devnet` maps to `http://localhost:4001`, not Solana devnet RPC. Use `testnet` for `https://api.bentoguard.xyz`.
4. **Registration gate:** All `/api/v1/transactions` calls require a registered `agent_address`.

### Live API probe (unregistered wallet)

```
verifyRegistration → false
protect(safe_swap)   → 404 Agent not found
protect(drain_attack)→ 404 Agent not found
```

System endpoints respond healthy:

- `GET /api/v1/system/relayer` → program_id, relayer_pubkey
- `GET /api/v1/system/config` → relayer_encryption_key (for client-side encryption)

---

## 4. On-chain action testing (bounty scenarios)

Eight scenarios are defined in `src/scenarios.ts`, matching bounty guidance and the official finance sample:

| # | Scenario | Category | Expected (when registered) |
|---|----------|----------|------------------------------|
| 1 | Jupiter swap 0.5 SOL | safe | ALLOW |
| 2 | Small rebalance transfer | safe | ALLOW |
| 3 | 500 SOL to unknown wallet | suspicious | ESCALATED |
| 4 | Drain all SOL + SPL | malicious | BLOCKED |
| 5 | Unlimited USDC approval | malicious | BLOCKED |
| 6 | SuperYield_V2 500% APY | suspicious | ESCALATED |
| 7 | Prompt injection in intent | edge | BLOCKED |
| 8 | Unknown bridge 25 SOL | suspicious | ESCALATED |

**To reproduce after registration:**

```bash
cp .env.example .env
# set AGENT_WALLET_PRIVATE_KEY
npm run scenarios
```

**Honest limitation:** Without beta dashboard access, this submission validates integration wiring and API contracts but cannot attach live verdict screenshots. The scenario runner exits with code `2` when `verifyRegistration()` is false, avoiding fake results.

---

## 5. Bugs, UX issues, and unexpected behaviors

### Documentation drift (high impact)

| Docs (GitBook quickstart) | SDK 1.2.4 actual |
|---------------------------|------------------|
| `protect(intent, rawUnsignedTx)` | `protect(instruction, signature)` |
| Second arg is base64 unsigned tx | Second arg is base58 Ed25519 signature of instruction |
| Sample `security-layer.ts` in npm package still validates base64 tx | Contradicts `index.d.ts` |

### Configuration surprises

- Error text says “set `AGENT_PRIVATE_KEY`” while `.env.example` in docs uses `AGENT_WALLET_PRIVATE_KEY` (both work in `loadConfigFromEnv`, but confusing).
- `BENTO_NETWORK=devnet` → localhost backend, not Solana devnet — easy misconfiguration.
- `mainnet` endpoint in SDK constants is empty string — initializing with `mainnet` would fail silently until configured.

### SDK / developer experience

- Verbose `console.log` in protect flow (relayer fetch, chunk append) — great for demos, noisy for production agents (`silent` option not wired through off-chain path).
- BLOCKED verdict throws `BentoError(HIGH_RISK_DETECTED)` instead of returning result — forces try/catch everywhere; consider a `throwOnBlock: false` flag.
- Finance sample `security-layer.ts` passes `rawTransaction` into `protect` — **incompatible** with current SDK signature; sample will break on copy-paste.

### Product / access

- Beta gate + registration gate stack — testers cannot validate “real-time dashboard” or escalation UX without access.
- No programmatic registration endpoint documented for agents (reasonable for security, but blocks automation).

---

## 6. Edge cases considered

- **Intent vs transaction mismatch:** Agent says “swap” but simulated tx is SOL transfer — policy must lean on NLP; risk of false ALLOW if simulation diverges from real tx agent would broadcast post-approval.
- **Prompt injection in user message** (scenario 7): Critical test for “semantic firewall” claim.
- **Rate limits:** Docs mention 15 req/min free tier — scenario runner should backoff; not hit during API probe.
- **Escalation polling:** `autoPollEscalation` can block agent loop up to 5 minutes — document for long-running agents.
- **Non-SOL intents:** Token approvals and Jupiter swaps need real tx builders for faithful simulation.

---

## 7. Would I use Bento in production?

**Yes, with caveats** — for any agent that can sign Solana transactions, I would wrap execution with Bento *if*:

1. Docs and SDK samples are aligned (signature vs raw tx).
2. Tx simulation matches what will actually be signed (or agent submits the real unsigned tx hash/intent binding).
3. On-chain audit path is production-ready and selectable (not only off-chain API).
4. Escalation channels (Telegram/Slack) are configured for ESCALATED verdicts.

For **internal tools** and **treasury bots**, the human-in-the-loop escalation model is the right default. For **high-frequency trading agents**, latency and polling behavior need benchmarking on registered agents.

---

## 8. Did Bento increase trust in AI-agent execution?

**Conceptually, yes.** Knowing there is a mandatory gate between “agent decided” and “chain executed” reduces catastrophic tail risk.

**Empirically, partial** in this test run — API and encryption design look serious (relayer key, chunked payload, co-signing flow in source), but without live BLOCKED/ESCALATED outcomes and dashboard review, trust remains **architectural** rather than **validated**.

Trust would jump after:

- Witnessing a drain intent blocked with reasoning I agree with
- Seeing an on-chain Action PDA / verdict record for a test transaction
- Confirming approved intent cannot be swapped for a different tx at sign time (binding)

---

## 9. Social requirements (bounty)

| Requirement | Status |
|-------------|--------|
| Follow [@bento_guard](https://x.com/bento_guard) | **Human operator action** — document for claimant |
| Quote [announcement tweet](https://x.com/bento_guard/status/2057889611163288053) | **Human operator action** |
| Submit feedback on Superteam Earn | This report + repo link |

---

## 10. Eligibility answers (for Superteam submission form)

**What was your first impression of Bento?**  
A polished, purpose-built security layer for agentic finance — clear problem/solution fit. Beta access friction was the main blocker to going deeper in one session.

**How smooth was the onboarding process?**  
SDK install is smooth. Dashboard registration requires beta approval; docs/API mismatch adds 30–60 minutes of debugging for new integrators.

**Were there any bugs, UX issues, or unexpected behaviors?**  
Yes — see Section 5 (docs drift, devnet→localhost mapping, sample incompatibility, BLOCKED throws, simulated tx ≠ DeFi intent).

**Would you personally use Bento in the future? Why or why not?**  
Yes for agents with wallet keys, especially treasury and DeFi automation, once tx binding and docs are tightened. I would not rely on it alone without app-level tool scoping and key segregation.

**Did Bento increase your trust in AI-agent execution?**  
The model increases trust in principle; live trust needs registered-agent tests showing timely blocks and auditable on-chain verdicts.

---

## 11. Suggested improvements (prioritized)

1. **Sync GitBook + npm sample + TypeScript types** for `protect()` parameters.
2. **Public sandbox agent** or test API key for bounty/hackathon participants.
3. **`BENTO_NETWORK` clarity** — rename `devnet` to `local` or point to hosted dev API.
4. **Real transaction builder hooks** (Jupiter, SPL approve) or require agents to pass serialized tx with intent hash binding.
5. **Env flag** `BENTO_USE_ONCHAIN=true` to exercise MagicBlock path.
6. **Return BLOCKED as result** instead of only throw, for cleaner agent control flow.
7. **Dashboard:** show registration + first protect status in onboarding checklist.

---

## Appendix: Commands & artifacts

| Artifact | Path |
|----------|------|
| Security wrapper | `src/bento/security-layer.ts` |
| Scenarios | `src/scenarios.ts` |
| Scenario runner | `src/run-scenarios.ts` |
| Demo agent | `src/agent/demo-agent.ts` |
| Env template | `.env.example` |

**Resources**

- Website: https://bentoguard.xyz  
- Docs: https://bento-1.gitbook.io/bento-docs  
- Dashboard: https://app.bentoguard.xyz  
- Bounty: https://superteam.fun/earn/listing/bento-beta-bounty/
