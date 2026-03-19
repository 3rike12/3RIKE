import { Router, Response } from 'express';
import { mintAndRecord, getBalance } from '../services/token.service.js';
import { logMessage } from '../services/consensus.service.js';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { encryptAmount, isEncryptionReady } from '../services/encryption.service.js';

const router = Router();

// Protect all investment routes
router.use(authMiddleware);

// POST /api/investment/purchase
router.post('/purchase', async (req: AuthRequest, res: Response) => {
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
});

// GET /api/investment/stats
router.get('/stats', async (req: AuthRequest, res: Response) => {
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
});

// GET /api/investment/history
router.get('/history', async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const investments = await prisma.investment.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ success: true, data: investments });
});

export default router;
