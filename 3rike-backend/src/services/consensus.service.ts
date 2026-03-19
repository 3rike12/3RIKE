import {
  TopicMessageSubmitTransaction,
  TopicId,
} from '@hashgraph/sdk';
import { getClient, getHederaState, isMockMode } from '../config/hedera.js';
import { v4 as uuid } from 'uuid';

export async function logMessage(
  topicKey: 'loanTopicId' | 'investmentTopicId' | 'savingsTopicId',
  payload: Record<string, unknown>
): Promise<{ txId: string; sequenceNumber: number }> {
  const state = getHederaState();
  const topicIdStr = state[topicKey];

  if (!topicIdStr) {
    throw new Error(`Topic ${topicKey} not initialized`);
  }

  if (isMockMode()) {
    const seq = Math.floor(Math.random() * 10000);
    return { txId: `mock-tx-${uuid().slice(0, 8)}`, sequenceNumber: seq };
  }

  const client = getClient();
  const topicId = TopicId.fromString(topicIdStr);
  const message = JSON.stringify({ ...payload, timestamp: new Date().toISOString() });

  const tx = await new TopicMessageSubmitTransaction()
    .setTopicId(topicId)
    .setMessage(message)
    .execute(client);

  const receipt = await tx.getReceipt(client);
  const sequenceNumber = receipt.topicSequenceNumber
    ? Number(receipt.topicSequenceNumber)
    : 0;

  console.log(`[HCS] Message sent to ${topicIdStr}. Seq: ${sequenceNumber}`);

  return { txId: tx.transactionId.toString(), sequenceNumber };
}
