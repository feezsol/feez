import { Connection, PublicKey, Transaction } from "@solana/web3.js";
import { createCloseAccountInstruction, TOKEN_PROGRAM_ID } from "@solana/spl-token";

const HELIUS_RPC = `https://mainnet.helius-rpc.com/?api-key=`;

export interface TokenAccountInfo {
  pubkey: string;
  mint: string;
  balance: number;
  decimals: number;
  rentLamports: number;
  rentSol: number;
  symbol?: string;
  name?: string;
  logo?: string;
  usdValue?: number;
}

// Fetch all token accounts for a wallet using standard RPC
export async function fetchTokenAccounts(walletAddress: string, heliusApiKey: string): Promise<TokenAccountInfo[]> {
  const connection = new Connection(`${HELIUS_RPC}${heliusApiKey}`, "confirmed");
  const owner = new PublicKey(walletAddress);

  const response = await connection.getParsedTokenAccountsByOwner(owner, {
    programId: TOKEN_PROGRAM_ID,
  });

  const accounts: TokenAccountInfo[] = response.value.map((item) => {
    const info = item.account.data.parsed.info;
    const balance = info.tokenAmount?.uiAmount || 0;
    const decimals = info.tokenAmount?.decimals || 0;
    const rentLamports = item.account.lamports;

    return {
      pubkey: item.pubkey.toBase58(),
      mint: info.mint,
      balance,
      decimals,
      rentLamports,
      rentSol: rentLamports / 1_000_000_000,
    };
  });

  return accounts;
}

// Fetch token metadata from Helius DAS API
export async function enrichTokenMetadata(
  accounts: TokenAccountInfo[],
  heliusApiKey: string
): Promise<TokenAccountInfo[]> {
  if (accounts.length === 0) return accounts;

  const mints = [...new Set(accounts.map((a) => a.mint))];

  // Batch fetch metadata via Helius DAS
  try {
    const res = await fetch(`https://mainnet.helius-rpc.com/?api-key=${heliusApiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getAssetBatch",
        params: { ids: mints.slice(0, 100) },
      }),
    });

    const json = await res.json();
    const assets = json.result || [];

    const metaMap: Record<string, { symbol?: string; name?: string; logo?: string }> = {};
    for (const asset of assets) {
      if (asset?.id) {
        metaMap[asset.id] = {
          symbol: asset.content?.metadata?.symbol || undefined,
          name: asset.content?.metadata?.name || undefined,
          logo: asset.content?.links?.image || asset.content?.files?.[0]?.uri || undefined,
        };
      }
    }

    return accounts.map((a) => ({
      ...a,
      symbol: metaMap[a.mint]?.symbol || undefined,
      name: metaMap[a.mint]?.name || undefined,
      logo: metaMap[a.mint]?.logo || undefined,
    }));
  } catch {
    return accounts;
  }
}

// Fetch USD prices from Jupiter Price API
export async function fetchTokenPrices(mints: string[]): Promise<Record<string, number>> {
  if (mints.length === 0) return {};

  const prices: Record<string, number> = {};

  // Jupiter supports batching up to 100 mints
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += 100) {
    chunks.push(mints.slice(i, i + 100));
  }

  for (const chunk of chunks) {
    try {
      const res = await fetch(`https://api.jup.ag/price/v2?ids=${chunk.join(",")}`);
      const json = await res.json();
      if (json.data) {
        for (const [mint, info] of Object.entries(json.data)) {
          prices[mint] = (info as any)?.price ? parseFloat((info as any).price) : 0;
        }
      }
    } catch {
      // Skip on error
    }
  }

  return prices;
}

// Build close account transactions - batches multiple closes into single transactions
export async function buildBurnTransactions(
  accounts: TokenAccountInfo[],
  ownerAddress: string,
  heliusApiKey: string
): Promise<Transaction[]> {
  const connection = new Connection(`${HELIUS_RPC}${heliusApiKey}`, "confirmed");
  const owner = new PublicKey(ownerAddress);

  const transactions: Transaction[] = [];
  const { blockhash } = await connection.getLatestBlockhash("confirmed");

  // Pack up to 20 close instructions per transaction (safe limit)
  const CLOSES_PER_TX = 20;
  for (let i = 0; i < accounts.length; i += CLOSES_PER_TX) {
    const batch = accounts.slice(i, i + CLOSES_PER_TX);
    const tx = new Transaction();
    tx.recentBlockhash = blockhash;
    tx.feePayer = owner;

    for (const account of batch) {
      tx.add(
        createCloseAccountInstruction(
          new PublicKey(account.pubkey),
          owner, // destination - receive rent
          owner, // authority
          [],
          TOKEN_PROGRAM_ID
        )
      );
    }

    transactions.push(tx);
  }

  return transactions;
}

// Send transactions via Phantom
export async function sendBurnTransactions(
  transactions: Transaction[],
  onProgress?: (completed: number, total: number) => void
): Promise<string[]> {
  const phantom = (window as any).solana;
  if (!phantom?.isPhantom) throw new Error("Phantom wallet not found");

  const signatures: string[] = [];

  for (let i = 0; i < transactions.length; i++) {
    const signed = await phantom.signTransaction(transactions[i]);
    const connection = new Connection("https://api.mainnet-beta.solana.com", "confirmed");

    const sig = await connection.sendRawTransaction(signed.serialize(), {
      skipPreflight: false,
      preflightCommitment: "confirmed",
    });

    await connection.confirmTransaction(sig, "confirmed");
    signatures.push(sig);
    onProgress?.(i + 1, transactions.length);
  }

  return signatures;
}
