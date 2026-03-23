import { Router, Response } from 'express';
import { mintAndRecord, getBalance } from '../services/token.service.js';
import { logMessage } from '../services/consensus.service.js';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { encryptAmount, isEncryptionReady } from '../services/encryption.service.js';
import { createNotification } from '../services/notification.service.js';

const router = Router();

// Protect all investment routes
router.use(authMiddleware);

// POST /api/investment/purchase
router.post('/purchase', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { type, quantity, totalPrice } = req.body;

    if (!type || !quantity || !totalPrice) {
      res.status(400).json({ success: false, error: 'Missing type, quantity, or totalPrice' });
      return;
    }

    // Check USDC wallet balance (primary currency)
    const wallet = await prisma.walletBalance.findUnique({ where: { userId } });
    if (!wallet || wallet.usdc < totalPrice) {
      res.status(400).json({ success: false, error: 'Insufficient USDC balance' });
      return;
    }

    const { txId, tokensMinted, investmentId } = await mintAndRecord(userId, type, quantity, totalPrice);

    // Deduct from USDC wallet and record transaction
    await Promise.all([
      prisma.walletBalance.update({
        where: { userId },
        data: { usdc: { decrement: totalPrice } },
      }),
      prisma.transaction.create({
        data: {
          userId,
          type: 'investment',
          amount: totalPrice,
          encryptedAmount: isEncryptionReady() ? encryptAmount(totalPrice) : null,
          direction: 'debit',
          txId,
        },
      }),
    ]);

    const hcsResult = await logMessage('investmentTopicId', {
      action: 'PURCHASE',
      investmentId,
      userId,
      type,
      quantity,
      totalPrice,
      tokensMinted,
      txId,
    });

    // Create notification
    await createNotification(
      userId,
      'Investment purchased',
      `${tokensMinted} tokens minted for your ${type} investment.`,
      'success',
      'investment',
      totalPrice
    );

    res.json({
      success: true,
      data: {
        investmentId,
        txId,
        tokensMinted,
        topicSequenceNumber: hcsResult.sequenceNumber,
        hcsTxId: hcsResult.txId,
      },
    });
  } catch (err) {
    console.error('[Investment] Purchase error:', err);
    res.status(500).json({ success: false, error: 'Investment purchase failed' });
  }
});

// GET /api/investment/stats
router.get('/stats', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;

    const investments = await prisma.investment.findMany({ where: { userId } });
    const fleetInvestments = investments.filter((i: { type: string }) => i.type === 'fleet');
    const shareInvestments = investments.filter((i: { type: string }) => i.type === 'share');

    const tokenBalance = await getBalance(userId);

    res.json({
      success: true,
      data: {
        fleets: {
          owned: fleetInvestments.reduce((sum: number, i: { quantity: number }) => sum + i.quantity, 0),
          active: fleetInvestments.length,
          completed: 0,
        },
        shares: {
          owned: shareInvestments.reduce((sum: number, i: { quantity: number }) => sum + i.quantity, 0),
          active: shareInvestments.length,
          completed: 0,
        },
        tokenBalance,
      },
    });
  } catch (err) {
    console.error('[Investment] Stats error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch investment stats' });
  }
});

// GET /api/investment/history
router.get('/history', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const investments = await prisma.investment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: investments });
  } catch (err) {
    console.error('[Investment] History error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch investment history' });
  }
});

export default router;
