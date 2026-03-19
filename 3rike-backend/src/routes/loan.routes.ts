import { Router, Response } from 'express';
import { logMessage } from '../services/consensus.service.js';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { encryptAmount, isEncryptionReady } from '../services/encryption.service.js';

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
      processingFee,
      totalPayback,
      currencySymbol = '$',
      dueDate,
    } = req.body;

    if (!amount || !duration) {
      res.status(400).json({ success: false, error: 'Missing amount or duration' });
      return;
    }

    // Check USDC wallet balance for processing fee
    const fee = processingFee || 0;
    if (fee > 0) {
      const wallet = await prisma.walletBalance.findUnique({ where: { userId } });
      if (!wallet || wallet.usdc < fee) {
        res.status(400).json({ success: false, error: 'Insufficient USDC balance for processing fee' });
        return;
      }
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
        processingFee: processingFee || 0,
        totalPayback: totalPayback || amount * 1.05,
        currencySymbol,
        dueDate: dueDate || '',
        status: 'pending',
        txId: hcsResult.txId,
        topicSequenceNumber: hcsResult.sequenceNumber,
      },
    });

    // Deduct processing fee from USDC balance if applicable
    if (fee > 0) {
      await Promise.all([
        prisma.walletBalance.update({
          where: { userId },
          data: { usdc: { decrement: fee } },
        }),
        prisma.transaction.create({
          data: {
            userId,
            type: 'loan_fee',
            amount: fee,
            encryptedAmount: isEncryptionReady() ? encryptAmount(fee) : null,
            direction: 'debit',
            txId: hcsResult.txId,
          },
        }),
      ]);
    }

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
