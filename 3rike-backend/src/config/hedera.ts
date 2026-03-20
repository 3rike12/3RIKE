import {
  Client,
  AccountId,
  PrivateKey,
  TokenCreateTransaction,
  TopicCreateTransaction,
} from '@hashgraph/sdk';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { HederaState } from '../types/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.resolve(__dirname, '../../.hedera-state.json');

let client: Client;
let operatorId: AccountId;
let operatorKey: PrivateKey;
let hederaState: HederaState = {
  tokenId: null,
  loanTopicId: null,
  investmentTopicId: null,
  savingsTopicId: null,
};

function loadState(): HederaState | null {
  // First try environment variables (for deployed environments without filesystem)
  if (process.env.HEDERA_TOKEN_ID && process.env.HEDERA_LOAN_TOPIC_ID) {
    console.log('[Hedera] Loading state from environment variables');
    return {
      tokenId: process.env.HEDERA_TOKEN_ID,
      loanTopicId: process.env.HEDERA_LOAN_TOPIC_ID,
      investmentTopicId: process.env.HEDERA_INVESTMENT_TOPIC_ID || null,
      savingsTopicId: process.env.HEDERA_SAVINGS_TOPIC_ID || null,
    };
  }

  // Fall back to state file
  try {
    if (fs.existsSync(STATE_FILE)) {
      return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
    }
  } catch {
    console.warn('[Hedera] Could not load state file, will recreate resources');
  }
  return null;
}

function saveState() {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(hederaState, null, 2));
  } catch (err) {
    console.warn('[Hedera] Could not save state file (read-only filesystem?):', err);
  }
}

export async function initHedera() {
  const accountId = process.env.HEDERA_ACCOUNT_ID;
  const privateKey = process.env.HEDERA_PRIVATE_KEY;
  const network = process.env.HEDERA_NETWORK || 'testnet';

  if (!accountId || !privateKey) {
    throw new Error('HEDERA_ACCOUNT_ID and HEDERA_PRIVATE_KEY are required');
  }

  operatorId = AccountId.fromString(accountId);
  operatorKey = PrivateKey.fromStringED25519(privateKey);

  client = network === 'mainnet' ? Client.forMainnet() : Client.forTestnet();
  client.setOperator(operatorId, operatorKey);

  console.log(`[Hedera] Connected to ${network} as ${accountId}`);

  // Load existing state from env vars or state file
  const existingState = loadState();
  if (existingState?.tokenId && existingState?.loanTopicId) {
    hederaState = existingState;
    console.log('[Hedera] Loaded existing state:', hederaState);
    return;
  }

  // Create 3RFT token
  console.log('[Hedera] Creating 3RFT token...');
  const tokenTx = await new TokenCreateTransaction()
    .setTokenName('3RIKE Fleet Token')
    .setTokenSymbol('3RFT')
    .setDecimals(2)
    .setInitialSupply(0)
    .setTreasuryAccountId(operatorId)
    .setSupplyKey(operatorKey)
    .execute(client);
  const tokenReceipt = await tokenTx.getReceipt(client);
  hederaState.tokenId = tokenReceipt.tokenId!.toString();
  console.log(`[Hedera] Token created: ${hederaState.tokenId}`);

  // Create topics
  const topicNames = ['INVESTMENT', 'LOAN', 'SAVINGS'] as const;
  const topicKeys: (keyof HederaState)[] = ['investmentTopicId', 'loanTopicId', 'savingsTopicId'];

  for (let i = 0; i < topicNames.length; i++) {
    console.log(`[Hedera] Creating ${topicNames[i]} topic...`);
    const topicTx = await new TopicCreateTransaction()
      .setTopicMemo(`3RIKE ${topicNames[i]} Audit Trail`)
      .execute(client);
    const topicReceipt = await topicTx.getReceipt(client);
    (hederaState as any)[topicKeys[i]] = topicReceipt.topicId!.toString();
    console.log(`[Hedera] ${topicNames[i]} topic: ${(hederaState as any)[topicKeys[i]]}`);
  }

  saveState();
  console.log('[Hedera] All resources initialized and state saved.');
}

export function getClient(): Client {
  return client;
}

export function getOperatorId(): AccountId {
  return operatorId;
}

export function getOperatorKey(): PrivateKey {
  return operatorKey;
}

export function getHederaState(): HederaState {
  return hederaState;
}
