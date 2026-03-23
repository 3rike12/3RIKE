import { prisma } from '../lib/prisma.js';

export async function createNotification(
  userId: string,
  title: string,
  message: string,
  type: 'success' | 'error' | 'info' = 'info',
  category: 'general' | 'loan' | 'savings' | 'investment' | 'withdrawal' = 'general',
  amount?: number
) {
  return prisma.notification.create({
    data: { userId, title, message, type, category, amount },
  });
}
