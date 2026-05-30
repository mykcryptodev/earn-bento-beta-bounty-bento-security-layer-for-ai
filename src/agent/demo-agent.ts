import "dotenv/config";
import { secureExecute } from "../bento/security-layer.js";

/**
 * Minimal autonomous-style agent loop: parse a CLI intent, gate with Bento, then act.
 * Chain broadcast is intentionally omitted — execution only proceeds on ALLOW.
 */
async function runAgent(intent: string) {
  console.log(`\nAgent intent: ${intent}\n`);

  const verdict = await secureExecute({ instruction: intent });

  console.log("Bento verdict:");
  console.log(`  Recommendation: ${verdict.recommendation}`);
  console.log(`  Risk score:     ${verdict.riskScore}`);
  console.log(`  Action ID:      ${verdict.actionId ?? "n/a"}`);
  console.log(`  Reasoning:      ${verdict.reasoning}`);

  if (verdict.recommendation === "ALLOW") {
    console.log("\n✓ Policy approved — agent would sign and broadcast here.");
    return;
  }

  if (verdict.recommendation === "ESCALATED") {
    console.log(
      "\n⚠ Escalated — human approval required (dashboard / Telegram / webhook).",
    );
    if (verdict.reviewUrl) console.log(`  Review: ${verdict.reviewUrl}`);
    return;
  }

  console.log("\n✗ Blocked — transaction must not execute.");
}

const intent =
  process.argv.slice(2).join(" ") ||
  "Swap 0.5 SOL for USDC on Jupiter with 1% slippage";

runAgent(intent).catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
