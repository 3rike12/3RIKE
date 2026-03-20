import {
  TransferTransaction,
  AccountBalanceQuery,
  AccountId,
  Hbar,
  TokenId,
} from '@hashgraph/sdk';
import { getClient, getOperatorId } from '../config/hedera.js';

const USDC_TOKEN_ID = process.env.HEDERA_USDC_TOKEN_ID || '0.0.456858';

export async function transferHbar(
  toAccountId: string,
  amount: number
): Promise<{ txId: string; amount: number }> {
  const client = getClient();
  const operatorId = getOperatorId();
  const recipientId = AccountId.fromString(toAccountId);

  const tx = await new TransferTransaction()
    .addHbarTransfer(operatorId, new Hbar(-amount))
    .addHbarTransfer(recipientId, new Hbar(amount))
    .execute(client);

  const receipt = await tx.getReceipt(client);
  console.log(`[Payment] Transferred ${amount} HBAR to ${toAccountId}. Status: ${receipt.status}`);

  return { txId: tx.transactionId.toString(), amount };
}

/**
 * Transfer USDC from operator treasury to a user's Hedera account.
 * Operator pays all gas fees (fee delegation).
 */
export async function transferUSDC(
  toAccountId: string,
  amount: number
): Promise<{ txId: string; amount: number }> {
  const client = getClient();
  const operatorId = getOperatorId();
  const recipientId = AccountId.fromString(toAccountId);
  const tokenId = TokenId.fromString(USDC_TOKEN_ID);

  // USDC has 6 decimals on Hedera
  const tokenAmount = Math.round(amount * 1_000_000);

  const tx = await new TransferTransaction()
    .addTokenTransfer(tokenId, operatorId, -tokenAmount)
    .addTokenTransfer(tokenId, recipientId, tokenAmount)
    .execute(client);

  const receipt = await tx.getReceipt(client);
  console.log(`[Payment] Transferred ${amount} USDC to ${toAccountId}. Status: ${receipt.status}`);

  return { txId: tx.transactionId.toString(), amount };
}

export async function getBalance(): Promise<{ hbar: number }> {
  const client = getClient();
  const operatorId = getOperatorId();

  const balance = await new AccountBalanceQuery()
    .setAccountId(operatorId)
    .execute(client);

  return { hbar: balance.hbars.toBigNumber().toNumber() };
}
