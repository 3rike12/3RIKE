import { Router, Response } from 'express';
import { transferHbar, transferUSDC } from '../services/payment.service.js';
import { logMessage } from '../services/consensus.service.js';
import { getHederaState } from '../config/hedera.js';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { encryptAmount, isEncryptionReady } from '../services/encryption.service.js';
import { createNotification } from '../services/notification.service.js';

const router = Router();

// Protect all payment routes
router.use(authMiddleware);

// POST /api/payment/withdraw
router.post('/withdraw', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const { toAccountId, amount, chain, currency } = req.body;

    if (!toAccountId || !amount) {
      res.status(400).json({ success: false, error: 'Missing toAccountId or amount' });
      return;
    }

    const wallet = await prisma.walletBalance.findUnique({ where: { userId } });

    // Determine if this is a USDC or HBAR withdrawal
    const isUsdc = currency === 'usdc' || currency === 'USDC';

    if (isUsdc) {
      // Check USDC balance
      if (!wallet || wallet.usdc < amount) {
        res.status(400).json({ success: false, error: 'Insufficient USDC balance' });
        return;
      }

      const result = await transferUSDC(toAccountId, amount);

      await Promise.all([
        prisma.walletBalance.update({
          where: { userId },
          data: { usdc: { decrement: amount } },
        }),
        prisma.transaction.create({
          data: {
            userId,
            type: 'withdrawal',
            amount,
            encryptedAmount: isEncryptionReady() ? encryptAmount(amount) : null,
            direction: 'debit',
            txId: result.txId,
            memo: 'USDC withdrawal',
          },
        }),
      ]);

      const hcsResult = await logMessage('investmentTopicId', {
        action: 'WITHDRAW_USDC',
        userId,
        toAccountId,
        amount,
        currency: 'USDC',
        txId: result.txId,
      });

      // Create notification
      await createNotification(
        userId,
        'Withdrawal completed',
        `Withdrawal of $${amount.toLocaleString()} USDC completed.`,
        'success',
        'withdrawal',
        amount
      );

      res.json({
        success: true,
        data: {
          txId: result.txId,
          amount: result.amount,
          currency: 'USDC',
          topicSequenceNumber: hcsResult.sequenceNumber,
        },
      });
    } else {
      // Legacy HBAR withdrawal
      if (!wallet || wallet.hbar < amount) {
        res.status(400).json({ success: false, error: 'Insufficient balance' });
        return;
      }

      const result = await transferHbar(toAccountId, amount);

      await Promise.all([
        prisma.walletBalance.update({
          where: { userId },
          data: { hbar: { decrement: amount } },
        }),
        prisma.transaction.create({
          data: {
            userId,
            type: 'withdrawal',
            amount,
            encryptedAmount: isEncryptionReady() ? encryptAmount(amount) : null,
            direction: 'debit',
            txId: result.txId,
          },
        }),
      ]);

      const hcsResult = await logMessage('investmentTopicId', {
        action: 'WITHDRAW',
        userId,
        toAccountId,
        amount,
        chain: chain || 'hedera',
        txId: result.txId,
      });

      // Create notification
      await createNotification(
        userId,
        'Withdrawal completed',
        `Withdrawal of ${amount} HBAR completed.`,
        'success',
        'withdrawal',
        amount
      );

      res.json({
        success: true,
        data: {
          txId: result.txId,
          amount: result.amount,
          topicSequenceNumber: hcsResult.sequenceNumber,
        },
      });
    }
  } catch (err) {
    console.error('[Payment] Withdraw error:', err);
    res.status(500).json({ success: false, error: 'Withdrawal failed' });
  }
});

// GET /api/payment/balance
router.get('/balance', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const wallet = await prisma.walletBalance.findUnique({ where: { userId } });
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { hederaAccountId: true },
    });
    const state = getHederaState();

    res.json({
      success: true,
      data: {
        usdc: wallet?.usdc ?? 0,
        hbar: wallet?.hbar ?? 0,
        accountId: user?.hederaAccountId || process.env.HEDERA_ACCOUNT_ID || 'mock-account',
        tokenId: state.tokenId,
        userId,
      },
    });
  } catch (err) {
    console.error('[Payment] Balance error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch balance' });
  }
});

// GET /api/payment/transactions
router.get('/transactions', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const transactions = await prisma.transaction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json({ success: true, data: transactions });
  } catch (err) {
    console.error('[Payment] Transactions error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch transactions' });
  }
});

export default router;
