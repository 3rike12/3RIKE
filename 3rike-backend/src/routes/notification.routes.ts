import { Router, Response } from 'express';
import { prisma } from '../lib/prisma.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

// GET /api/notifications
router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const category = req.query.category as string | undefined;

    const where: { userId: string; category?: string } = { userId };
    if (category) where.category = category;

    const notifications = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    res.json({ success: true, data: notifications });
  } catch (err) {
    console.error('[Notification] List error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch notifications' });
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;
    const notification = await prisma.notification.findUnique({ where: { id: req.params.id as string } });

    if (!notification || notification.userId !== userId) {
      res.status(404).json({ success: false, error: 'Notification not found' });
      return;
    }

    await prisma.notification.update({
      where: { id: req.params.id as string },
      data: { read: true },
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[Notification] Mark read error:', err);
    res.status(500).json({ success: false, error: 'Failed to mark notification as read' });
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.userId!;

    await prisma.notification.updateMany({
      where: { userId, read: false },
      data: { read: true },
    });

    res.json({ success: true });
  } catch (err) {
    console.error('[Notification] Mark all read error:', err);
    res.status(500).json({ success: false, error: 'Failed to mark notifications as read' });
  }
});

export default router;
