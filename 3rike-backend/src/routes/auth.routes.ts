import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma.js';
import { createHederaAccount } from '../services/wallet.service.js';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';

const router = Router();
const SALT_ROUNDS = 12;

// POST /api/auth/register
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { firstName, lastName, email, phone, password, pin } = req.body;

    if (!firstName || !lastName || !phone || !password || !pin) {
      res.status(400).json({ success: false, error: 'Missing required fields' });
      return;
    }

    // Check uniqueness
    const emailToCheck = email ? email.trim().toLowerCase() : null;
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { phone },
          ...(emailToCheck ? [{ email: emailToCheck }] : []),
        ],
      },
    });

    if (existingUser) {
      const field = existingUser.phone === phone ? 'phone number' : 'email';
      res.status(409).json({ success: false, error: `A user with this ${field} already exists` });
      return;
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const pinHash = await bcrypt.hash(pin, SALT_ROUNDS);

    const normalizedEmail = email ? email.trim().toLowerCase() : null;

    const user = await prisma.user.create({
      data: {
        firstName,
        lastName,
        email: normalizedEmail,
        phone,
        passwordHash,
        pinHash,
      },
    });

    // Create initial token balance and wallet balance
    await Promise.all([
      prisma.tokenBalance.create({ data: { userId: user.id, balance: 0 } }),
      prisma.walletBalance.create({ data: { userId: user.id, hbar: 0, usdc: 0 } }),
    ]);

    // Create Hedera account for the user (non-blocking)
    try {
      await createHederaAccount(user.id);
    } catch (err) {
      console.error('[Auth] Failed to create Hedera account (non-fatal):', err);
    }

    // Flag that email was provided (OTP is now sent from frontend via Supabase)
    const emailSent = !!email;

    res.json({
      success: true,
      data: {
        userId: user.id,
        emailSent,
        message: emailSent
          ? 'Account created. Please check your email to verify.'
          : 'Account created successfully.',
      },
    });
  } catch (err) {
    console.error('[Auth] Register error:', err);
    res.status(500).json({ success: false, error: 'Registration failed' });
  }
});

// POST /api/auth/verify-email
router.post('/verify-email', async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email) {
      res.status(400).json({ success: false, error: 'Email is required' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await prisma.user.findFirst({
      where: { email: normalizedEmail },
    });

    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerificationToken: null,
      },
    });

    res.json({ success: true, data: { message: 'Email verified successfully' } });
  } catch (err) {
    console.error('[Auth] Verify email error:', err);
    res.status(500).json({ success: false, error: 'Email verification failed' });
  }
});

// POST /api/auth/login
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { phone, pin } = req.body;

    if (!phone || !pin) {
      res.status(400).json({ success: false, error: 'Phone and PIN are required' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { phone } });

    if (!user) {
      res.status(401).json({ success: false, error: 'Invalid credentials' });
      return;
    }

    const pinValid = await bcrypt.compare(pin, user.pinHash);
    if (!pinValid) {
      res.status(401).json({ success: false, error: 'Invalid credentials' });
      return;
    }

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET!, { expiresIn: '7d' });

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
          emailVerified: user.emailVerified,
          hederaAccountId: user.hederaAccountId,
        },
      },
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ success: false, error: 'Login failed' });
  }
});

// POST /api/auth/verify-pin — Protected
router.post('/verify-pin', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const { pin } = req.body;

    if (!pin) {
      res.status(400).json({ success: false, error: 'PIN is required' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { id: req.userId! } });

    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }

    const pinValid = await bcrypt.compare(pin, user.pinHash);
    if (!pinValid) {
      res.status(401).json({ success: false, error: 'Invalid PIN' });
      return;
    }

    res.json({ success: true, data: { message: 'PIN verified successfully' } });
  } catch (err) {
    console.error('[Auth] Verify PIN error:', err);
    res.status(500).json({ success: false, error: 'PIN verification failed' });
  }
});

// GET /api/auth/me — Protected
router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId! },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phone: true,
        emailVerified: true,
        hederaAccountId: true,
      },
    });

    if (!user) {
      res.status(404).json({ success: false, error: 'User not found' });
      return;
    }

    res.json({ success: true, data: user });
  } catch (err) {
    console.error('[Auth] Me error:', err);
    res.status(500).json({ success: false, error: 'Failed to fetch user' });
  }
});

export default router;
