import {
  AccountCreateTransaction,
  TokenAssociateTransaction,
  Hbar,
  AccountId,
} from '@hashgraph/sdk';
import { getClient, getOperatorId, getOperatorKey, isMockMode } from '../config/hedera.js';
import { prisma } from '../lib/prisma.js';
import { v4 as uuid } from 'uuid';

const USDC_TOKEN_ID = process.env.HEDERA_USDC_TOKEN_ID || '0.0.456858';

/**
 * Creates a new Hedera account for a user, funded by the operator.
 * Auto-associates USDC token to the new account.
 */
export async function createHederaAccount(userId: string): Promise<string> {
  if (isMockMode()) {
    const mockAccountId = `0.0.mock-${uuid().slice(0, 8)}`;
    await prisma.user.update({
      where: { id: userId },
      data: { hederaAccountId: mockAccountId },
    });
    console.log(`[Wallet] Mock account created for user ${userId}: ${mockAccountId}`);
    return mockAccountId;
  }

  const client = getClient();
  const operatorKey = getOperatorKey();

  // Create a new account with zero initial balance
  const createTx = await new AccountCreateTransaction()
    .setInitialBalance(new Hbar(0))
    .setKey(operatorKey.publicKey)
    .setMaxAutomaticTokenAssociations(10)
    .execute(client);

  const receipt = await createTx.getReceipt(client);
  const newAccountId = receipt.accountId!.toString();

  console.log(`[Wallet] Created Hedera account ${newAccountId} for user ${userId}`);

  // Auto-associate USDC token to the new account
  try {
    const associateTx = await new TokenAssociateTransaction()
      .setAccountId(AccountId.fromString(newAccountId))
      .setTokenIds([USDC_TOKEN_ID])
      .freezeWith(client)
      .sign(operatorKey);

    const associateResult = await associateTx.execute(client);
    await associateResult.getReceipt(client);
    console.log(`[Wallet] USDC token ${USDC_TOKEN_ID} associated with account ${newAccountId}`);
  } catch (err) {
    console.warn(`[Wallet] USDC token association failed (non-fatal):`, err);
  }

  // Store the account ID on the user
  await prisma.user.update({
    where: { id: userId },
    data: { hederaAccountId: newAccountId },
  });

  return newAccountId;
}
