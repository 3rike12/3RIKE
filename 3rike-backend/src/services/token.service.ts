import {
  TokenMintTransaction,
  TokenId,
} from '@hashgraph/sdk';
import { getClient, getHederaState, getOperatorKey, isMockMode } from '../config/hedera.js';
import { prisma } from '../lib/prisma.js';
import { v4 as uuid } from 'uuid';

export async function mintAndRecord(
  userId: string,
  type: 'fleet' | 'share',
  quantity: number,
  totalPrice: number
): Promise<{ txId: string; tokensMinted: number; investmentId: string }> {
  const tokensPerUnit = type === 'fleet' ? 25 : 1;
  const tokensMinted = quantity * tokensPerUnit;
  // Amount is in smallest denomination (2 decimals), so multiply by 100
  const mintAmount = tokensMinted * 100;

  let txId: string;

  if (isMockMode()) {
    txId = `mock-tx-${uuid().slice(0, 8)}`;
  } else {
    const client = getClient();
    const state = getHederaState();
    const tokenId = TokenId.fromString(state.tokenId!);

    const mintTx = await new TokenMintTransaction()
      .setTokenId(tokenId)
      .setAmount(mintAmount)
      .freezeWith(client)
      .sign(getOperatorKey());

    const mintResponse = await mintTx.execute(client);
    const receipt = await mintResponse.getReceipt(client);
    txId = mintResponse.transactionId.toString();
    console.log(`[Token] Minted ${tokensMinted} 3RFT tokens. Status: ${receipt.status}`);
  }

  const investment = await prisma.investment.create({
    data: {
      userId,
      type,
      quantity,
      totalPrice,
      tokensMinted,
      txId,
      topicSequenceNumber: 0,
    },
  });

  // Upsert token balance
  await prisma.tokenBalance.upsert({
    where: { userId },
    create: { userId, balance: tokensMinted },
    update: { balance: { increment: tokensMinted } },
  });

  return { txId, tokensMinted, investmentId: investment.id };
}

export async function getBalance(userId: string): Promise<number> {
  const balance = await prisma.tokenBalance.findUnique({ where: { userId } });
  return balance?.balance || 0;
}
