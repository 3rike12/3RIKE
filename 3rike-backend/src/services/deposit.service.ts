import { prisma } from '../lib/prisma.js';
import { encryptAmount, isEncryptionReady } from './encryption.service.js';

const OPERATOR_ACCOUNT_ID = process.env.HEDERA_ACCOUNT_ID || '';
const USDC_TOKEN_ID = process.env.HEDERA_USDC_TOKEN_ID || '0.0.456858';
const HEDERA_NETWORK = process.env.HEDERA_NETWORK || 'testnet';
const MIRROR_NODE_BASE = HEDERA_NETWORK === 'mainnet'
  ? 'https://mainnet.mirrornode.hedera.com/api/v1'
  : 'https://testnet.mirrornode.hedera.com/api/v1';
const POLL_INTERVAL = 30_000; // 30 seconds

let lastTimestamp: string | null = null;
let lastUsdcTimestamp: string | null = null;

// --- Legacy HBAR deposit detection (operator account + memo) ---

interface MirrorTransaction {
  transaction_id: string;
  consensus_timestamp: string;
  memo_base64: string;
  transfers: Array<{
    account: string;
    amount: number;
  }>;
}

interface MirrorResponse {
  transactions: MirrorTransaction[];
}

export async function checkForDeposits(): Promise<void> {
  try {
    let url = `${MIRROR_NODE_BASE}/transactions?account.id=${OPERATOR_ACCOUNT_ID}&type=credit&order=desc&limit=25&result=success`;
    if (lastTimestamp) {
      url += `&timestamp=gt:${lastTimestamp}`;
    }

    const response = await fetch(url);
    if (!response.ok) {
      console.error(`[Deposit] Mirror node returned ${response.status}`);
      return;
    }

    const data: MirrorResponse = await response.json();

    if (!data.transactions || data.transactions.length === 0) return;

    // Update lastTimestamp to the most recent
    lastTimestamp = data.transactions[0].consensus_timestamp;

    for (const tx of data.transactions) {
      // Decode memo (base64) — should contain the userId
      let memo = '';
      try {
        memo = Buffer.from(tx.memo_base64, 'base64').toString('utf-8').trim();
      } catch {
        continue;
      }

      if (!memo) continue;

      // Find the credit amount to the operator account (in tinybars)
      const operatorTransfer = tx.transfers.find(
        (t) => t.account === OPERATOR_ACCOUNT_ID && t.amount > 0
      );

      if (!operatorTransfer) continue;

      const hbarAmount = operatorTransfer.amount / 100_000_000; // tinybars to HBAR

      // Skip tiny amounts (fees, dust)
      if (hbarAmount < 0.01) continue;

      // Check if this transaction was already recorded
      const existing = await prisma.transaction.findFirst({
        where: { txId: tx.transaction_id },
      });
      if (existing) continue;

      // Look up user by memo (userId)
      const user = await prisma.user.findUnique({ where: { id: memo } });
      if (!user) {
        console.warn(`[Deposit] No user found for memo: ${memo} (tx: ${tx.transaction_id})`);
        continue;
      }

      // Credit the user's wallet balance
      await prisma.$transaction([
        prisma.walletBalance.upsert({
          where: { userId: user.id },
          create: { userId: user.id, hbar: hbarAmount },
          update: { hbar: { increment: hbarAmount } },
        }),
        prisma.transaction.create({
          data: {
            userId: user.id,
            type: 'deposit',
            amount: hbarAmount,
            encryptedAmount: isEncryptionReady() ? encryptAmount(hbarAmount) : null,
            direction: 'credit',
            txId: tx.transaction_id,
            memo,
          },
        }),
      ]);

      console.log(`[Deposit] Credited ${hbarAmount} HBAR to user ${user.id} (tx: ${tx.transaction_id})`);
    }
  } catch (err) {
    console.error('[Deposit] Error checking for deposits:', err);
  }
}

// --- USDC deposit detection (per user account) ---

interface MirrorTokenTransfer {
  token_id: string;
  account: string;
  amount: number;
}

interface MirrorTokenTransaction {
  transaction_id: string;
  consensus_timestamp: string;
  token_transfers: MirrorTokenTransfer[];
}

interface MirrorTokenResponse {
  transactions: MirrorTokenTransaction[];
}

export async function checkForUsdcDeposits(): Promise<void> {
  try {
    // Get all users with Hedera accounts
    const users = await prisma.user.findMany({
      where: { hederaAccountId: { not: null } },
      select: { id: true, hederaAccountId: true },
    });

    if (users.length === 0) return;

    // Check each user's account for USDC transactions
    for (const user of users) {
      if (!user.hederaAccountId) continue;

      try {
        let url = `${MIRROR_NODE_BASE}/transactions?account.id=${user.hederaAccountId}&transactiontype=CRYPTOTRANSFER&order=desc&limit=25&result=success`;
        if (lastUsdcTimestamp) {
          url += `&timestamp=gt:${lastUsdcTimestamp}`;
        }

        const response = await fetch(url);
        if (!response.ok) continue;

        const data: MirrorTokenResponse = await response.json();
        if (!data.transactions || data.transactions.length === 0) continue;

        // Update timestamp from the most recent transaction
        const newestTimestamp = data.transactions[0].consensus_timestamp;
        if (!lastUsdcTimestamp || newestTimestamp > lastUsdcTimestamp) {
          lastUsdcTimestamp = newestTimestamp;
        }

        for (const tx of data.transactions) {
          if (!tx.token_transfers) continue;

          // Find USDC credit transfers to this user's account
          const usdcCredits = tx.token_transfers.filter(
            (t) => t.token_id === USDC_TOKEN_ID && t.amount > 0 && t.account === user.hederaAccountId
          );

          for (const credit of usdcCredits) {
            const usdcAmount = credit.amount / 1_000_000; // USDC has 6 decimals on Hedera

            if (usdcAmount < 0.01) continue;

            // Check if already recorded
            const existing = await prisma.transaction.findFirst({
              where: { txId: tx.transaction_id, userId: user.id },
            });
            if (existing) continue;

            // Credit the user's USDC wallet balance
            await prisma.$transaction([
              prisma.walletBalance.upsert({
                where: { userId: user.id },
                create: { userId: user.id, hbar: 0, usdc: usdcAmount },
                update: { usdc: { increment: usdcAmount } },
              }),
              prisma.transaction.create({
                data: {
                  userId: user.id,
                  type: 'deposit',
                  amount: usdcAmount,
                  encryptedAmount: isEncryptionReady() ? encryptAmount(usdcAmount) : null,
                  direction: 'credit',
                  txId: tx.transaction_id,
                  memo: `USDC deposit to ${credit.account}`,
                },
              }),
            ]);

            console.log(`[USDC Deposit] Credited ${usdcAmount} USDC to user ${user.id} (tx: ${tx.transaction_id})`);
          }
        }
      } catch (err) {
        console.error(`[USDC Deposit] Error checking account ${user.hederaAccountId}:`, err);
      }
    }
  } catch (err) {
    console.error('[USDC Deposit] Error checking for USDC deposits:', err);
  }
}

let intervalId: ReturnType<typeof setInterval> | null = null;

export function startDepositPolling(): void {
  console.log(`[Deposit] Starting deposit polling every ${POLL_INTERVAL / 1000}s for account ${OPERATOR_ACCOUNT_ID}`);

  // Run once immediately, then on interval
  checkForDeposits();
  checkForUsdcDeposits();
  intervalId = setInterval(() => {
    checkForDeposits();
    checkForUsdcDeposits();
  }, POLL_INTERVAL);
}

export function stopDepositPolling(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}

/**
 * Force a full re-scan of all USDC deposits (ignores lastUsdcTimestamp).
 * Call this to pick up deposits that were missed due to wrong token ID.
 */
export async function rescanUsdcDeposits(): Promise<{ credited: number }> {
  let credited = 0;
  try {
    const users = await prisma.user.findMany({
      where: { hederaAccountId: { not: null } },
      select: { id: true, hederaAccountId: true },
    });

    for (const user of users) {
      if (!user.hederaAccountId) continue;

      try {
        const url = `${MIRROR_NODE_BASE}/transactions?account.id=${user.hederaAccountId}&transactiontype=CRYPTOTRANSFER&order=desc&limit=100&result=success`;

        const response = await fetch(url);
        if (!response.ok) continue;

        const data: MirrorTokenResponse = await response.json();
        if (!data.transactions || data.transactions.length === 0) continue;

        for (const tx of data.transactions) {
          if (!tx.token_transfers) continue;

          const usdcCredits = tx.token_transfers.filter(
            (t) => t.token_id === USDC_TOKEN_ID && t.amount > 0 && t.account === user.hederaAccountId
          );

          for (const credit of usdcCredits) {
            const usdcAmount = credit.amount / 1_000_000;
            if (usdcAmount < 0.01) continue;

            const existing = await prisma.transaction.findFirst({
              where: { txId: tx.transaction_id, userId: user.id },
            });
            if (existing) continue;

            await prisma.$transaction([
              prisma.walletBalance.upsert({
                where: { userId: user.id },
                create: { userId: user.id, hbar: 0, usdc: usdcAmount },
                update: { usdc: { increment: usdcAmount } },
              }),
              prisma.transaction.create({
                data: {
                  userId: user.id,
                  type: 'deposit',
                  amount: usdcAmount,
                  encryptedAmount: isEncryptionReady() ? encryptAmount(usdcAmount) : null,
                  direction: 'credit',
                  txId: tx.transaction_id,
                  memo: `USDC deposit to ${credit.account} (rescan)`,
                },
              }),
            ]);

            credited++;
            console.log(`[USDC Rescan] Credited ${usdcAmount} USDC to user ${user.id} (tx: ${tx.transaction_id})`);
          }
        }
      } catch (err) {
        console.error(`[USDC Rescan] Error checking account ${user.hederaAccountId}:`, err);
      }
    }
  } catch (err) {
    console.error('[USDC Rescan] Error:', err);
  }
  return { credited };
}
