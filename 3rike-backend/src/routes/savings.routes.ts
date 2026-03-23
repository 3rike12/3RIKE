import { Router, Response } from 'express';
import { logMessage } from '../services/consensus.service.js';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { createNotification } from '../services/notification.service.js';

const router = Router();

// Protect all savings routes
router.use(authMiddleware);

// POST /api/savings/create
router.post('/create', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const {
      reason,
      targetAmount,
      saveAmount,
      frequency,
      preferredDay,
      savingsMode,
      startDate,
      endDate,
    } = req.body;

    if (!reason || !targetAmount || !savingsMode) {
      res.status(400).json({ success: false, error: 'Missing required fields' });
      return;
    }

    // Log to HCS
    const hcsResult = await logMessage('savingsTopicId', {
      action: 'SAVINGS_GOAL_CREATED',
      userId,
      reason,
      targetAmount,
      saveAmount,
      savingsMode,
    });

    const goal = await prisma.savingsGoal.create({
      data: {
        userId,
        reason,
        targetAmount: Number(targetAmount),
        saveAmount: Number(saveAmount) || 0,
        frequency: frequency || '',
        preferredDay: preferredDay || '',
        savingsMode,
        startDate: startDate || '',
        endDate: endDate || '',
        txId: hcsResult.txId,
        topicSequenceNumber: hcsResult.sequenceNumber,
      },
    });

    // Create notification
    await createNotification(
      userId,
      'Savings goal created',
      `Your savings goal "${reason}" for $${Number(targetAmount).toLocaleString()} has been created.`,
      'success',
      'savings',
      Number(targetAmount)
    );

    res.json({
      success: true,
      data: {
        goalId: goal.id,
        txId: hcsResult.txId,
        topicSequenceNumber: hcsResult.sequenceNumber,
      },
    });
  } catch (err) {
    console.error('[Savings] Create error:', err);
    res.status(500).json({ success: false, error: 'Failed to create savings goal' });
  }
});

// GET /api/savings/list
router.get('/list', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const goals = await prisma.savingsGoal.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: goals });
  } catch (err) {
    console.error('[Savings] List error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch savings goals' });
  }
});

// GET /api/savings/:goalId
router.get('/:goalId', async (req: AuthRequest, res: Response) => {
  try {
    const goal = await prisma.savingsGoal.findUnique({
      where: { id: req.params.goalId as string },
    });

    if (!goal || goal.userId !== req.userId) {
      res.status(404).json({ success: false, error: 'Savings goal not found' });
      return;
    }

    res.json({ success: true, data: goal });
  } catch (err) {
    console.error('[Savings] Get error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch savings goal' });
  }
});

export default router;
