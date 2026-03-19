import { Router, Request, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { transferUSDC } from '../services/payment.service.js';
import { encryptAmount, isEncryptionReady } from '../services/encryption.service.js';

const router = Router();

const FLW_SECRET_KEY = process.env.FLUTTERWAVE_SECRET_KEY || '';
const FLW_WEBHOOK_HASH = process.env.FLUTTERWAVE_WEBHOOK_HASH || '';

// ── Webhook (unauthenticated — Flutterwave calls this) ──────────────
// Must be registered BEFORE authMiddleware
router.post('/webhook', async (req: Request, res: Response) => {
  try {
    const hash = req.headers['verif-hash'] as string | undefined;
    if (!FLW_WEBHOOK_HASH || hash !== FLW_WEBHOOK_HASH) {
      res.status(401).json({ success: false, error: 'Unauthorized' });
      return;
    }

    const { data } = req.body;
    if (!data || data.status !== 'successful') {
      res.status(200).json({ success: true, message: 'Ignored non-successful event' });
      return;
    }

    const transactionId = data.id;
    const userId = data.meta?.userId;
    if (!transactionId || !userId) {
      res.status(400).json({ success: false, error: 'Missing transactionId or userId in meta' });
      return;
    }

    const memo = `flw-${transactionId}`;

    // Deduplication
    const existing = await prisma.transaction.findFirst({ where: { memo } });
    if (existing) {
      res.status(200).json({ success: true, message: 'Already processed' });
      return;
    }

    // Look up user
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { hederaAccountId: true },
    });
    if (!user?.hederaAccountId) {
      console.error(`[Flutterwave Webhook] No Hedera account for user ${userId}`);
      res.status(400).json({ success: false, error: 'No Hedera account' });
      return;
    }

    // Verify with Flutterwave API
    const verifyRes = await fetch(
      `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`,
      { headers: { Authorization: `Bearer ${FLW_SECRET_KEY}` } }
    );
    const verifyData = await verifyRes.json();

    if (
      verifyData.status !== 'success' ||
      verifyData.data?.status !== 'successful' ||
      verifyData.data?.currency !== 'USD'
    ) {
      console.error('[Flutterwave Webhook] Verification failed:', verifyData);
      res.status(400).json({ success: false, error: 'Payment verification failed' });
      return;
    }

    const amount = verifyData.data.amount;

    // Transfer USDC from treasury to user
    const result = await transferUSDC(user.hederaAccountId, amount);

    // Record transaction + update balance
    await Promise.all([
      prisma.transaction.create({
        data: {
          userId,
          type: 'deposit',
          amount,
          encryptedAmount: isEncryptionReady() ? encryptAmount(amount) : null,
          direction: 'credit',
          txId: result.txId,
          memo,
        },
      }),
      prisma.walletBalance.upsert({
        where: { userId },
        create: { userId, usdc: amount, hbar: 0 },
        update: { usdc: { increment: amount } },
      }),
    ]);

    console.log(`[Flutterwave Webhook] Credited $${amount} USDC to ${user.hederaAccountId} (tx: ${result.txId})`);
    res.status(200).json({ success: true });
  } catch (err) {
    console.error('[Flutterwave Webhook] Error:', err);
    res.status(500).json({ success: false, error: 'Internal error' });
  }
});

// ── Auth-protected routes below ─────────────────────────────────────
router.use(authMiddleware);

// POST /api/onramp/verify — Frontend calls after Flutterwave popup succeeds
router.post('/verify', async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { transactionId, amount } = req.body as { transactionId: number; amount: number };

  if (!transactionId || !amount || amount <= 0) {
    res.status(400).json({ success: false, error: 'Invalid transactionId or amount' });
    return;
  }

  try {
    // Look up user's Hedera account
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { hederaAccountId: true },
    });
    if (!user?.hederaAccountId) {
      res.status(400).json({ success: false, error: 'No Hedera account found' });
      return;
    }

    const memo = `flw-${transactionId}`;

    // Deduplication
    const existing = await prisma.transaction.findFirst({ where: { memo } });
    if (existing) {
      res.status(200).json({ success: true, data: { txId: existing.txId, amount: existing.amount, duplicate: true } });
      return;
    }

    // Verify with Flutterwave API
    const verifyRes = await fetch(
      `https://api.flutterwave.com/v3/transactions/${transactionId}/verify`,
      { headers: { Authorization: `Bearer ${FLW_SECRET_KEY}` } }
    );
    const verifyData = await verifyRes.json();

    if (
      verifyData.status !== 'success' ||
      verifyData.data?.status !== 'successful' ||
      verifyData.data?.currency !== 'USD'
    ) {
      console.error('[Flutterwave Verify] Verification failed:', verifyData);
      res.status(400).json({ success: false, error: 'Payment verification failed' });
      return;
    }

    // Validate amount matches what Flutterwave reports
    const verifiedAmount = verifyData.data.amount;
    if (verifiedAmount !== amount) {
      console.error(`[Flutterwave Verify] Amount mismatch: expected ${amount}, got ${verifiedAmount}`);
      res.status(400).json({ success: false, error: 'Amount mismatch' });
      return;
    }

    // Transfer USDC from treasury to user
    const result = await transferUSDC(user.hederaAccountId, verifiedAmount);

    // Record transaction + update balance
    await Promise.all([
      prisma.transaction.create({
        data: {
          userId,
          type: 'deposit',
          amount: verifiedAmount,
          encryptedAmount: isEncryptionReady() ? encryptAmount(verifiedAmount) : null,
          direction: 'credit',
          txId: result.txId,
          memo,
        },
      }),
      prisma.walletBalance.upsert({
        where: { userId },
        create: { userId, usdc: verifiedAmount, hbar: 0 },
        update: { usdc: { increment: verifiedAmount } },
      }),
    ]);

    res.json({
      success: true,
      data: { txId: result.txId, amount: verifiedAmount },
    });
  } catch (err) {
    console.error('[Flutterwave Verify] Error:', err);
    res.status(500).json({ success: false, error: 'Failed to process deposit' });
  }
});

export default router;
