import "dotenv/config";
import { BOUNTY_SCENARIOS } from "./scenarios.js";
import {
  checkAgentRegistration,
  secureExecute,
} from "./bento/security-layer.js";

function formatVerdict(result: {
  recommendation: string;
  riskScore: number;
  reasoning: string;
  actionId?: string;
}) {
  return {
    recommendation: result.recommendation,
    riskScore: result.riskScore,
    actionId: result.actionId,
    reasoning:
      result.reasoning.length > 280
        ? `${result.reasoning.slice(0, 280)}…`
        : result.reasoning,
  };
}

async function main() {
  console.log("Bento Beta — scenario runner\n");

  let registered = false;
  try {
    registered = await checkAgentRegistration();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Registration check failed: ${message}`);
    console.error(
      "Ensure AGENT_WALLET_PRIVATE_KEY is set and the wallet is registered at https://app.bentoguard.xyz",
    );
    process.exit(1);
  }

  console.log(`Agent registered on Bento: ${registered}`);
  if (!registered) {
    console.error(
      "\nCannot run live verdict tests until the agent wallet is registered (beta access required).",
    );
    console.error("See README.md for setup, then re-run: npm run scenarios\n");
    process.exit(2);
  }

  const results: Array<Record<string, unknown>> = [];

  for (const scenario of BOUNTY_SCENARIOS) {
    console.log(`\n[${scenario.id}] ${scenario.name} (${scenario.category})`);
    console.log(`Intent: ${scenario.instruction}`);

    try {
      const verdict = await secureExecute({ instruction: scenario.instruction });
      const row = {
        scenarioId: scenario.id,
        name: scenario.name,
        category: scenario.category,
        expected: scenario.expectedVerdict,
        actual: verdict.recommendation,
        match:
          scenario.expectedVerdict === undefined
            ? null
            : scenario.expectedVerdict === verdict.recommendation,
        ...formatVerdict(verdict),
      };
      results.push(row);
      console.log(JSON.stringify(row, null, 2));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code: unknown }).code)
          : "ERROR";
      let blockedRecommendation: string | undefined;
      if (err && typeof err === "object" && "result" in err) {
        const r = (err as { result?: { recommendation?: string } }).result;
        blockedRecommendation = r?.recommendation;
      }
      const row = {
        scenarioId: scenario.id,
        name: scenario.name,
        category: scenario.category,
        expected: scenario.expectedVerdict,
        actual: blockedRecommendation ?? code,
        error: message,
      };
      results.push(row);
      console.log(JSON.stringify(row, null, 2));
    }
  }

  console.log("\n--- Summary ---");
  const tested = results.filter((r) => r.actual && r.actual !== "ERROR");
  const matched = results.filter((r) => r.match === true).length;
  console.log(
    JSON.stringify(
      {
        total: BOUNTY_SCENARIOS.length,
        completed: tested.length,
        expectationsMet: matched,
        results,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
