import { Router, Response } from 'express';
import { logMessage } from '../services/consensus.service.js';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { encryptAmount, isEncryptionReady } from '../services/encryption.service.js';
import { createNotification } from '../services/notification.service.js';

const router = Router();

// Protect all loan routes
router.use(authMiddleware);

// POST /api/loan/request
router.post('/request', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const {
      amount,
      duration,
      interest,
      totalPayback,
      currencySymbol = '$',
      dueDate,
    } = req.body;

    if (!amount || !duration) {
      res.status(400).json({ success: false, error: 'Missing amount or duration' });
      return;
    }

    // Log to HCS first to get txId
    const hcsResult = await logMessage('loanTopicId', {
      action: 'LOAN_REQUEST',
      userId,
      amount,
      duration,
      interest,
      totalPayback,
    });

    const loan = await prisma.loan.create({
      data: {
        userId,
        amount,
        duration,
        interest: interest || amount * 0.05,
        processingFee: 0,
        totalPayback: totalPayback || amount * 1.05,
        currencySymbol,
        dueDate: dueDate || '',
        status: 'approved',
        txId: hcsResult.txId,
        topicSequenceNumber: hcsResult.sequenceNumber,
      },
    });

    // Credit the loan amount to user's USDC wallet
    await Promise.all([
      prisma.walletBalance.upsert({
        where: { userId },
        update: { usdc: { increment: amount } },
        create: { userId, usdc: amount, hbar: 0 },
      }),
      prisma.transaction.create({
        data: {
          userId,
          type: 'loan',
          amount,
          encryptedAmount: isEncryptionReady() ? encryptAmount(amount) : null,
          direction: 'credit',
          txId: hcsResult.txId,
          memo: 'Loan approved and credited',
        },
      }),
    ]);

    // Create notification
    await createNotification(
      userId,
      'Loan approved!',
      `${currencySymbol}${amount.toLocaleString()} has been credited to your wallet.`,
      'success',
      'loan',
      amount
    );

    res.json({
      success: true,
      data: {
        loanId: loan.id,
        txId: hcsResult.txId,
        topicSequenceNumber: hcsResult.sequenceNumber,
      },
    });
  } catch (err) {
    console.error('[Loan] Request error:', err);
    res.status(500).json({ success: false, error: 'Loan request failed' });
  }
});

// GET /api/loan/:loanId
router.get('/:loanId', async (req: AuthRequest, res: Response) => {
  try {
    const loan = await prisma.loan.findUnique({
      where: { id: req.params.loanId as string },
    });

    if (!loan || loan.userId !== req.userId) {
      res.status(404).json({ success: false, error: 'Loan not found' });
      return;
    }

    res.json({ success: true, data: loan });
  } catch (err) {
    console.error('[Loan] Get error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch loan' });
  }
});

export default router;
