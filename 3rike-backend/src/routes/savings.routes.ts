import { Router, Response } from 'express';
import { logMessage } from '../services/consensus.service.js';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';

const router = Router();

// Protect all savings routes
router.use(authMiddleware);

// POST /api/savings/create
router.post('/create', async (req: AuthRequest, res: Response) => {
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

  res.json({
    success: true,
    data: {
      goalId: goal.id,
      txId: hcsResult.txId,
      topicSequenceNumber: hcsResult.sequenceNumber,
    },
  });
});

// GET /api/savings/list
router.get('/list', async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const goals = await prisma.savingsGoal.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });

  res.json({ success: true, data: goals });
});

// GET /api/savings/:goalId
router.get('/:goalId', async (req: AuthRequest, res: Response) => {
  const goal = await prisma.savingsGoal.findUnique({
    where: { id: req.params.goalId as string },
  });

  if (!goal || goal.userId !== req.userId) {
    res.status(404).json({ success: false, error: 'Savings goal not found' });
    return;
  }

  res.json({ success: true, data: goal });
});

export default router;
