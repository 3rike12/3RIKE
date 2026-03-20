import {
  TopicMessageSubmitTransaction,
  TopicId,
} from '@hashgraph/sdk';
import { getClient, getHederaState } from '../config/hedera.js';

export async function logMessage(
  topicKey: 'loanTopicId' | 'investmentTopicId' | 'savingsTopicId',
  payload: Record<string, unknown>
): Promise<{ txId: string; sequenceNumber: number }> {
  const state = getHederaState();
  const topicIdStr = state[topicKey];

  if (!topicIdStr) {
    throw new Error(`Topic ${topicKey} not initialized`);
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
