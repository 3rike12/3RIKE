import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { initHedera, getHederaState } from './config/hedera.js';
import { errorHandler } from './middleware/error.js';
import authRoutes from './routes/auth.routes.js';
import investmentRoutes from './routes/investment.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import loanRoutes from './routes/loan.routes.js';
import savingsRoutes from './routes/savings.routes.js';
import onrampRoutes from './routes/onramp.routes.js';
import aiRoutes from './routes/ai.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import { startDepositPolling, rescanUsdcDeposits } from './services/deposit.service.js';
import { initEncryption, isEncryptionReady } from './services/encryption.service.js';

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({
  origin: process.env.FRONTEND_URL
    ? [...process.env.FRONTEND_URL.split(',').map(o => o.trim()), 'http://localhost:5173']
    : '*',
}));
app.use(express.json());

// Health check
app.get('/api/health', (_req, res) => {
  const state = getHederaState();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    hedera: {
      tokenId: state.tokenId,
      loanTopicId: state.loanTopicId,
      investmentTopicId: state.investmentTopicId,
      savingsTopicId: state.savingsTopicId,
    },
    encryption: {
      provider: 'Zama TFHE',
      ready: isEncryptionReady(),
    },
  });
});

// Admin: rescan missed USDC deposits
app.post('/api/admin/rescan-deposits', async (_req, res) => {
  const result = await rescanUsdcDeposits();
  res.json({ success: true, data: result });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/investment', investmentRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/loan', loanRoutes);
app.use('/api/savings', savingsRoutes);
app.use('/api/onramp', onrampRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/notifications', notificationRoutes);

// Error handler
app.use(errorHandler);

async function start() {
  await initHedera().catch(err => {
    console.error('[Hedera] Initialization failed (non-fatal):', err.message);
  });
  await initEncryption().catch(err => {
    console.warn('[Zama] FHE encryption initialization failed (non-fatal):', err.message);
  });
  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`[Server] Running on port ${PORT}`);
    console.log(`[Server] Health: /api/health`);
    startDepositPolling();
  });
}

start().catch(console.error);
