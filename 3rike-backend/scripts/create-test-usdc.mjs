import {
  Client,
  AccountId,
  PrivateKey,
  TokenCreateTransaction,
  TokenMintTransaction,
  TokenType,
  TokenSupplyType,
} from '@hashgraph/sdk';

const ACCOUNT_ID = '0.0.8077181';
const PRIVATE_KEY = '302e020100300506032b657004220420cec62c3321d81cde8d01d8838db819906247ceefe75060ed9658020e074035c2';

const operatorId = AccountId.fromString(ACCOUNT_ID);
const operatorKey = PrivateKey.fromStringED25519(PRIVATE_KEY);

const client = Client.forTestnet();
client.setOperator(operatorId, operatorKey);

console.log('[1/3] Creating test USDC token on testnet...');

const createTx = await new TokenCreateTransaction()
  .setTokenName('Test USDC')
  .setTokenSymbol('tUSDC')
  .setTokenType(TokenType.FungibleCommon)
  .setSupplyType(TokenSupplyType.Infinite)
  .setDecimals(6) // USDC uses 6 decimals
  .setInitialSupply(0)
  .setTreasuryAccountId(operatorId)
  .setSupplyKey(operatorKey)
  .setAdminKey(operatorKey)
  .execute(client);

const createReceipt = await createTx.getReceipt(client);
const tokenId = createReceipt.tokenId.toString();
console.log(`[2/3] Token created: ${tokenId}`);

// Mint 100,000 tUSDC (with 6 decimals = 100000 * 10^6)
const mintAmount = 100_000 * 1_000_000; // 100,000 tUSDC
console.log(`[3/3] Minting 100,000 tUSDC to ${ACCOUNT_ID}...`);

const mintTx = await new TokenMintTransaction()
  .setTokenId(tokenId)
  .setAmount(mintAmount)
  .execute(client);

await mintTx.getReceipt(client);

console.log('\n✅ Done!');
console.log(`Token ID: ${tokenId}`);
console.log(`Minted: 100,000 tUSDC to ${ACCOUNT_ID}`);
console.log(`\nUpdate your .env:`);
console.log(`HEDERA_USDC_TOKEN_ID=${tokenId}`);

client.close();
