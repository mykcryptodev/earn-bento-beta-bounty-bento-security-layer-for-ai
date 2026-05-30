import {
  BentoClient,
  protect,
  verifyRegistration,
  type AnalysisResult,
  type BentoGuardConfig,
} from "@bentoguard/sdk";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";
import nacl from "tweetnacl";
import "dotenv/config";

export interface ProtectInput {
  instruction: string;
}

function signInstruction(instruction: string, keypair: Keypair): string {
  const message = new TextEncoder().encode(instruction);
  return bs58.encode(nacl.sign.detached(message, keypair.secretKey));
}

function resolveNetwork(): BentoGuardConfig["network"] {
  const raw = process.env.BENTO_NETWORK?.toLowerCase();
  if (raw === "devnet" || raw === "mainnet") return raw;
  // SDK uses testnet for https://api.bentoguard.xyz (not in strict typings)
  return "testnet" as BentoGuardConfig["network"];
}

export function ensureBentoInitialized(): BentoClient {
  if (!BentoClient.isInitialized()) {
    BentoClient.initialize({
      agentWalletPrivateKey: process.env.AGENT_WALLET_PRIVATE_KEY,
      network: resolveNetwork(),
      timeout: process.env.BENTO_PROTECT_TIMEOUT_MS
        ? Number(process.env.BENTO_PROTECT_TIMEOUT_MS)
        : undefined,
    });
  }
  return BentoClient.getInstance();
}

export async function checkAgentRegistration(): Promise<boolean> {
  ensureBentoInitialized();
  return verifyRegistration();
}

/**
 * Wraps an agent intent with Bento Guard before any chain execution.
 * The SDK builds a simulated transaction from the natural-language instruction,
 * encrypts it, and returns ALLOW | BLOCKED | ESCALATED.
 */
export async function secureExecute(
  input: ProtectInput,
): Promise<AnalysisResult> {
  if (!input.instruction?.trim()) {
    throw new Error("Instruction is required for Bento protect().");
  }

  const client = ensureBentoInitialized();
  const keypair = client.getAgentKeypair();
  const signature = signInstruction(input.instruction, keypair);

  return protect(input.instruction, signature, {
    autoPollEscalation: process.env.BENTO_AUTO_POLL_ESCALATION !== "false",
    pollIntervalMs: Number(process.env.BENTO_POLL_INTERVAL_MS ?? 2000),
    pollTimeoutMs: Number(process.env.BENTO_POLL_TIMEOUT_MS ?? 300000),
  });
}

export async function pollActionStatus(actionId: string) {
  const client = BentoClient.getInstance();
  return client.api.getActionStatus(actionId);
}
