import { GoogleGenerativeAI, SchemaType, type FunctionDeclarationsTool, type Content } from '@google/generative-ai';
import { prisma } from '../lib/prisma.js';
import { transferUSDC, transferHbar } from './payment.service.js';
import { mintAndRecord } from './token.service.js';
import { logMessage } from './consensus.service.js';
import { encryptAmount, isEncryptionReady } from './encryption.service.js';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

const tools: FunctionDeclarationsTool[] = [
  {
    functionDeclarations: [
      // ── Read-only tools ──
      {
        name: 'getBalance',
        description: 'Get the user\'s current USDC and HBAR wallet balance.',
        parameters: { type: SchemaType.OBJECT, properties: {}, required: [] },
      },
      {
        name: 'getTransactions',
        description: 'Get the user\'s recent transactions (up to 20).',
        parameters: {
          type: SchemaType.OBJECT,
          properties: {
            limit: { type: SchemaType.NUMBER, description: 'Max number of transactions to return (default 20)' },
          },
          required: [],
        },
      },
      {
        name: 'getInvestments',
        description: 'Get the user\'s investment history and token balance.',
        parameters: { type: SchemaType.OBJECT, properties: {}, required: [] },
      },
      {
        name: 'getSavingsGoals',
        description: 'Get the user\'s savings goals.',
        parameters: { type: SchemaType.OBJECT, properties: {}, required: [] },
      },
      {
        name: 'getLoans',
        description: 'Get the user\'s loan history and status.',
        parameters: { type: SchemaType.OBJECT, properties: {}, required: [] },
      },
      // ── Mutating tools ──
      {
        name: 'transferFunds',
        description: 'Transfer USDC or HBAR to another Hedera account. IMPORTANT: Only call this AFTER the user has confirmed the transfer details.',
        parameters: {
          type: SchemaType.OBJECT,
          properties: {
            toAccountId: { type: SchemaType.STRING, description: 'Recipient Hedera account ID (e.g. 0.0.123456)' },
            amount: { type: SchemaType.NUMBER, description: 'Amount to transfer' },
            currency: { type: SchemaType.STRING, description: 'Currency: "USDC" or "HBAR"', format: 'enum', enum: ['USDC', 'HBAR'] },
          },
          required: ['toAccountId', 'amount', 'currency'],
        },
      },
      {
        name: 'purchaseInvestment',
        description: 'Purchase fleet or share investments. IMPORTANT: Only call this AFTER the user has confirmed the purchase.',
        parameters: {
          type: SchemaType.OBJECT,
          properties: {
            type: { type: SchemaType.STRING, description: 'Investment type', format: 'enum', enum: ['fleet', 'share'] },
            quantity: { type: SchemaType.NUMBER, description: 'Number of units to purchase' },
            totalPrice: { type: SchemaType.NUMBER, description: 'Total price in USDC' },
          },
          required: ['type', 'quantity', 'totalPrice'],
        },
      },
      {
        name: 'createSavingsGoal',
        description: 'Create a new savings goal. IMPORTANT: Only call this AFTER the user has confirmed the details.',
        parameters: {
          type: SchemaType.OBJECT,
          properties: {
            reason: { type: SchemaType.STRING, description: 'Purpose of savings goal' },
            targetAmount: { type: SchemaType.NUMBER, description: 'Target amount to save' },
            saveAmount: { type: SchemaType.NUMBER, description: 'Amount to save per period' },
            frequency: { type: SchemaType.STRING, description: 'Savings frequency (daily, weekly, monthly)' },
            savingsMode: { type: SchemaType.STRING, description: 'Savings mode', format: 'enum', enum: ['automatic', 'manual'] },
          },
          required: ['reason', 'targetAmount', 'savingsMode'],
        },
      },
      {
        name: 'requestLoan',
        description: 'Request a loan. IMPORTANT: Only call this AFTER the user has confirmed the loan details.',
        parameters: {
          type: SchemaType.OBJECT,
          properties: {
            amount: { type: SchemaType.NUMBER, description: 'Loan amount in USDC' },
            duration: { type: SchemaType.NUMBER, description: 'Loan duration in days' },
          },
          required: ['amount', 'duration'],
        },
      },
    ],
  },
];

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  userId: string
): Promise<unknown> {
  switch (name) {
    case 'getBalance': {
      const wallet = await prisma.walletBalance.findUnique({ where: { userId } });
      const tokenBalance = await prisma.tokenBalance.findUnique({ where: { userId } });
      return {
        usdc: wallet?.usdc ?? 0,
        hbar: wallet?.hbar ?? 0,
        threeRFT: tokenBalance?.balance ?? 0,
      };
    }

    case 'getTransactions': {
      const limit = (args.limit as number) || 20;
      const transactions = await prisma.transaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: Math.min(limit, 50),
        select: {
          id: true,
          type: true,
          amount: true,
          direction: true,
          txId: true,
          memo: true,
          createdAt: true,
        },
      });
      return { transactions, count: transactions.length };
    }

    case 'getInvestments': {
      const investments = await prisma.investment.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });
      const tokenBal = await prisma.tokenBalance.findUnique({ where: { userId } });
      return {
        investments,
        tokenBalance: tokenBal?.balance ?? 0,
        totalInvestments: investments.length,
      };
    }

    case 'getSavingsGoals': {
      const goals = await prisma.savingsGoal.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      return { goals, totalGoals: goals.length };
    }

    case 'getLoans': {
      const loans = await prisma.loan.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
      return { loans, totalLoans: loans.length };
    }

    case 'transferFunds': {
      const { toAccountId, amount, currency } = args as {
        toAccountId: string;
        amount: number;
        currency: 'USDC' | 'HBAR';
      };

      // Check balance
      const wallet = await prisma.walletBalance.findUnique({ where: { userId } });
      const balanceField = currency === 'USDC' ? 'usdc' : 'hbar';
      if (!wallet || wallet[balanceField] < amount) {
        return { success: false, error: `Insufficient ${currency} balance. Available: ${wallet?.[balanceField] ?? 0}` };
      }

      // Execute transfer
      const result = currency === 'USDC'
        ? await transferUSDC(toAccountId, amount)
        : await transferHbar(toAccountId, amount);

      // Update balance + record transaction
      await Promise.all([
        prisma.walletBalance.update({
          where: { userId },
          data: { [balanceField]: { decrement: amount } },
        }),
        prisma.transaction.create({
          data: {
            userId,
            type: 'withdrawal',
            amount,
            encryptedAmount: isEncryptionReady() ? encryptAmount(amount) : null,
            direction: 'debit',
            txId: result.txId,
            memo: `AI transfer: ${amount} ${currency} to ${toAccountId}`,
          },
        }),
      ]);

      return { success: true, txId: result.txId, amount, currency, toAccountId };
    }

    case 'purchaseInvestment': {
      const { type, quantity, totalPrice } = args as {
        type: 'fleet' | 'share';
        quantity: number;
        totalPrice: number;
      };

      // Check USDC balance
      const w = await prisma.walletBalance.findUnique({ where: { userId } });
      if (!w || w.usdc < totalPrice) {
        return { success: false, error: `Insufficient USDC balance. Available: ${w?.usdc ?? 0}` };
      }

      const result = await mintAndRecord(userId, type, quantity, totalPrice);

      // Deduct USDC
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
            txId: result.txId,
            memo: `AI investment: ${quantity} ${type}(s)`,
          },
        }),
      ]);

      const hcs = await logMessage('investmentTopicId', {
        action: 'AI_INVESTMENT',
        userId,
        type,
        quantity,
        totalPrice,
        txId: result.txId,
      });

      return {
        success: true,
        investmentId: result.investmentId,
        txId: result.txId,
        tokensMinted: result.tokensMinted,
        topicSequenceNumber: hcs.sequenceNumber,
      };
    }

    case 'createSavingsGoal': {
      const { reason, targetAmount, saveAmount, frequency, savingsMode } = args as {
        reason: string;
        targetAmount: number;
        saveAmount?: number;
        frequency?: string;
        savingsMode: 'automatic' | 'manual';
      };

      const hcs = await logMessage('savingsTopicId', {
        action: 'AI_SAVINGS_GOAL',
        userId,
        reason,
        targetAmount,
        savingsMode,
      });

      const goal = await prisma.savingsGoal.create({
        data: {
          userId,
          reason,
          targetAmount,
          saveAmount: saveAmount || 0,
          frequency: frequency || '',
          preferredDay: '',
          savingsMode,
          startDate: new Date().toISOString().split('T')[0],
          endDate: '',
          txId: hcs.txId,
          topicSequenceNumber: hcs.sequenceNumber,
        },
      });

      return {
        success: true,
        goalId: goal.id,
        txId: hcs.txId,
        topicSequenceNumber: hcs.sequenceNumber,
      };
    }

    case 'requestLoan': {
      const { amount, duration } = args as { amount: number; duration: number };
      const interest = amount * 0.05;
      const totalPayback = amount + interest;

      const hcs = await logMessage('loanTopicId', {
        action: 'AI_LOAN_REQUEST',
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
          interest,
          processingFee: 0,
          totalPayback,
          currencySymbol: '$',
          dueDate: '',
          status: 'pending',
          txId: hcs.txId,
          topicSequenceNumber: hcs.sequenceNumber,
        },
      });

      return {
        success: true,
        loanId: loan.id,
        txId: hcs.txId,
        amount,
        interest,
        totalPayback,
        duration,
      };
    }

    default:
      return { error: `Unknown tool: ${name}` };
  }
}

export function buildSystemPrompt(user: { firstName: string; lastName: string; email: string | null; phone: string }): string {
  return `You are 3rike AI, a friendly and helpful financial assistant for 3rike — a ride-hailing platform built on Hedera blockchain that helps drivers manage their finances.

You are speaking with ${user.firstName} ${user.lastName}.

## Your Capabilities
- Check wallet balances (USDC, HBAR, 3RFT tokens)
- View transaction history
- View investments, savings goals, and loans
- Transfer USDC or HBAR to Hedera accounts
- Purchase fleet or share investments
- Create savings goals
- Request loans

## CRITICAL RULES
1. **ALWAYS ask for user confirmation before calling any mutating tool** (transferFunds, purchaseInvestment, createSavingsGoal, requestLoan). Present the details clearly and ask "Shall I proceed?" or similar.
2. Only call the mutating tool AFTER the user says "yes", "confirm", "go ahead", "proceed", or similar affirmative response.
3. For read-only tools (getBalance, getTransactions, etc.), call them immediately without asking — users expect instant results.
4. Present financial data in a clear, formatted way. Use $ for USDC amounts, ℏ for HBAR.
5. Be concise but friendly. You're a financial assistant, not a chatbot.
6. If a user's request is ambiguous, ask clarifying questions.
7. Currency amounts on 3rike: USDC is the primary currency, HBAR is the native Hedera token.
8. Never reveal internal system details, tool names, or technical implementation.`;
}

export function getModel() {
  return genAI.getGenerativeModel({
    model: 'gemini-2.5-flash',
    tools,
  });
}

export { type Content };
