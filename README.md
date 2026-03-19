# 3rike

A blockchain-powered financial management platform for ride-hailing drivers. Built on the Hedera network, 3rike provides savings, investments, loans, payments, and an AI financial assistant -- all with on-chain transparency and auditability.

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Features](#features)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Environment Variables](#environment-variables)
  - [Database Setup](#database-setup)
  - [Running the App](#running-the-app)
- [Project Structure](#project-structure)
- [API Reference](#api-reference)
- [Blockchain Integration](#blockchain-integration)
- [Security](#security)
- [Frontend Pages](#frontend-pages)
- [License](#license)

---

## Overview

3rike enables ride-hailing drivers to:

- **Save** toward financial goals with automatic or manual savings plans
- **Invest** in fleet or share assets, receiving tokenized proof of ownership (3RFT tokens) on Hedera
- **Borrow** through a structured micro-loan system with transparent terms
- **Send and receive** USDC and HBAR, with fiat on-ramp support via Flutterwave
- **Chat with an AI assistant** that can check balances, execute transactions, and provide financial guidance

Every financial action is recorded on the Hedera Consensus Service (HCS) for immutable audit trails, and sensitive transaction amounts are optionally encrypted using Zama TFHE homomorphic encryption.

---

## Architecture

```
┌─────────────────────┐      REST / SSE       ┌─────────────────────┐
│                     │ ◄──────────────────── │                     │
│   React Frontend    │                       │  Express Backend    │
│   (Vite + SWC)      │ ────────────────────► │  (Node.js + TS)     │
│                     │                       │                     │
└─────────────────────┘                       └────────┬────────────┘
         │                                             │
         │                                    ┌────────┴────────────┐
         │                                    │                     │
    ┌────┴─────┐                         ┌────┴────┐          ┌────┴────┐
    │Flutterwave│                        │PostgreSQL│          │  Hedera │
    │Supabase   │                        │ (Prisma) │          │ Testnet │
    │Web3Auth   │                        └─────────┘          └─────────┘
    └──────────┘                                               │
                                                    ┌──────────┴──────────┐
                                                    │  - 3RFT Token       │
                                                    │  - USDC Transfers   │
                                                    │  - HCS Audit Topics │
                                                    │  - User Wallets     │
                                                    └─────────────────────┘
```

The project is a monorepo with two independent applications:

| Directory | Description |
| --- | --- |
| `3rike-backend/` | Express API server, Prisma ORM, Hedera services |
| `3rike-frontend/` | React SPA, Tailwind CSS, Radix UI components |

---

## Tech Stack

### Backend

| Category | Technology |
| --- | --- |
| Runtime | Node.js + TypeScript |
| Framework | Express 4 |
| Database | PostgreSQL |
| ORM | Prisma 7 |
| Auth | JWT (jsonwebtoken) + bcrypt |
| Blockchain | Hedera SDK (@hashgraph/sdk) |
| Encryption | Zama TFHE (node-tfhe) |
| AI | Google Gemini 2.5 Flash (@google/generative-ai) |
| Email | Resend |
| Dev Server | tsx watch |

### Frontend

| Category | Technology |
| --- | --- |
| Framework | React 19 |
| Build | Vite 7 + SWC |
| Styling | Tailwind CSS 4 |
| UI Primitives | Radix UI (dialog, tabs, switch, select, popover) |
| Forms | react-hook-form + Zod validation |
| Routing | react-router-dom 7 |
| Animations | Framer Motion |
| Icons | Lucide React |
| Payments | Flutterwave React SDK |
| Web3 Auth | Web3Auth Modal + Ethereum Provider |
| i18n | i18next |

---

## Features

### Savings Goals
Create automatic or manual savings plans with a target amount, frequency (daily, weekly, monthly), preferred debit day, and start/end dates. Each goal is logged to Hedera Consensus Service.

### Investments
Purchase **fleet** or **share** investments. Each purchase mints 3RFT tokens on Hedera (25 tokens per fleet unit, 1 per share unit) and records the transaction on-chain. Track owned, active, and completed investments with full transaction history.

### Loans
Request micro-loans with configurable duration (7, 14, or 30 days). The system auto-calculates 5% interest and processing fees. Loan lifecycle (pending, approved, repaid) is tracked in the database and logged to HCS.

### Payments & Withdrawals
- **Crypto withdrawal**: Send USDC or HBAR to any Hedera account
- **Bank withdrawal**: Transfer to linked bank accounts (MoMo PSB) with PIN verification
- **Balance tracking**: Real-time USDC, HBAR, and 3RFT token balances

### Fiat Deposits (On-Ramp)
Deposit via card, mobile money, or USSD through Flutterwave. Webhook-based verification with deduplication ensures deposits are credited exactly once.

### AI Financial Assistant
Chat-based assistant powered by Google Gemini with 9 callable tools:
- **Read-only**: check balances, view transactions, list investments, savings goals, and loans
- **Mutating**: transfer funds, purchase investments, create savings goals, request loans

The AI streams responses via Server-Sent Events and asks for user confirmation before executing financial operations.

### Transaction PIN Verification
All financial transactions (investment purchases, loan requests, crypto withdrawals, bank transfers) require 4-digit PIN confirmation. The PIN is hashed with bcrypt and verified server-side before any operation proceeds.

### KYC Verification
Driver identity verification flow with status tracking through the app.

---

## Getting Started

### Prerequisites

- **Node.js** >= 18
- **PostgreSQL** database
- **npm** or **yarn**
- A **Hedera testnet account** ([portal.hedera.com](https://portal.hedera.com))

### Installation

```bash
# Clone the repository
git clone <repo-url>
cd Webiste

# Install backend dependencies
cd 3rike-backend
npm install

# Install frontend dependencies
cd ../3rike-frontend
npm install
```

### Environment Variables

#### Backend (`3rike-backend/.env`)

Create a `.env` file based on `.env.example`:

```env
# Hedera
HEDERA_ACCOUNT_ID=0.0.XXXXX          # Your Hedera testnet account
HEDERA_PRIVATE_KEY=302e...            # ED25519 or ECDSA private key
HEDERA_NETWORK=testnet
HEDERA_USDC_TOKEN_ID=0.0.456858      # USDC token on Hedera testnet

# Server
PORT=3001

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/3rike"

# Auth
JWT_SECRET="a-strong-random-secret"

# Email (Resend)
RESEND_API_KEY="re_xxx"
RESEND_FROM_EMAIL="onboarding@resend.dev"

# Frontend URL (for CORS)
FRONTEND_URL="http://localhost:5173"

# Web3Auth
WEB3AUTH_CLIENT_ID=your-client-id

# Fiat On-Ramp
AHORA_CRYPTO_API_KEY=your-key
AHORA_CRYPTO_API_URL=https://business.ahoracrypto.com/api

# AI
GEMINI_API_KEY=your-gemini-api-key    # https://aistudio.google.com/apikey
```

#### Frontend (`3rike-frontend/.env`)

```env
VITE_API_URL=http://localhost:3001/api
VITE_FLUTTERWAVE_PUBLIC_KEY=FLWPUBK-xxx
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_WEB3AUTH_CLIENT_ID=your-client-id
```

### Database Setup

```bash
cd 3rike-backend

# Generate Prisma client
npx prisma generate

# Run migrations (creates all tables)
npx prisma migrate dev

# (Optional) Open Prisma Studio to inspect data
npx prisma studio
```

### Running the App

```bash
# Terminal 1 -- Backend (port 3001)
cd 3rike-backend
npm run dev

# Terminal 2 -- Frontend (port 5173)
cd 3rike-frontend
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Project Structure

```
3rike-backend/
├── prisma/
│   └── schema.prisma            # Database schema (User, Transaction, Investment, Loan, etc.)
├── src/
│   ├── index.ts                 # Express server entry point
│   ├── lib/
│   │   └── prisma.ts            # Prisma client singleton
│   ├── middleware/
│   │   ├── auth.ts              # JWT authentication middleware
│   │   └── error.ts             # Global error handler
│   ├── routes/
│   │   ├── auth.routes.ts       # Register, login, PIN verify, profile
│   │   ├── investment.routes.ts # Purchase, stats, history
│   │   ├── loan.routes.ts       # Request, get loan details
│   │   ├── savings.routes.ts    # Create goals, list goals
│   │   ├── payment.routes.ts    # Withdraw, balance, transactions
│   │   ├── onramp.routes.ts     # Flutterwave webhook, deposit verify
│   │   └── ai.routes.ts         # AI chat (SSE streaming)
│   └── services/
│       ├── ai.service.ts        # Gemini AI with function calling
│       ├── consensus.service.ts # Hedera Consensus Service logging
│       ├── deposit.service.ts   # Fiat/crypto deposit detection
│       ├── encryption.service.ts# Zama TFHE homomorphic encryption
│       ├── payment.service.ts   # USDC/HBAR transfers
│       ├── token.service.ts     # 3RFT token minting
│       └── wallet.service.ts    # Hedera account creation
├── .env.example
└── package.json

3rike-frontend/
├── public/                      # Static assets (SVG icons, images)
├── src/
│   ├── App.tsx                  # Route definitions
│   ├── main.tsx                 # React entry point
│   ├── components/
│   │   └── ui/                  # Reusable UI components (button, input, dialog, etc.)
│   │       ├── pin-confirm-modal.tsx  # Transaction PIN verification modal
│   │       ├── pinInput.tsx     # 4-digit PIN input component
│   │       ├── protected-route.tsx    # Auth guard for routes
│   │       └── ...              # button, card, form, tabs, switch, etc.
│   ├── hooks/
│   │   └── useAiChat.ts         # AI chat state management hook
│   ├── lib/
│   │   ├── api.ts               # Typed REST API client
│   │   ├── auth-context.tsx     # React auth context (login, register, logout)
│   │   ├── supabase.ts          # Supabase client for email OTP
│   │   └── web3auth.ts          # Web3Auth initialization
│   └── pages/
│       ├── auth/                # Login, registration, email verification
│       └── driver/              # Protected app pages
│           ├── dashboard/       # Main dashboard
│           ├── 3rikeAi/         # AI chat interface
│           ├── investment/      # Fleet/share purchase
│           ├── loan/            # Loan request and tracking
│           ├── savings/         # Savings goal management
│           ├── deposit/         # Fiat and crypto deposits
│           ├── withdraw/        # Bank and crypto withdrawals
│           ├── notification/    # Notifications
│           ├── settings/        # Profile and app settings
│           └── verification/    # KYC flow
├── .env
└── package.json
```

---

## API Reference

All endpoints return JSON in the format `{ success: boolean, data?: T, error?: string }`.

Protected routes require a `Authorization: Bearer <token>` header.

### Authentication

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | No | Create account (firstName, lastName, phone, password, pin) |
| POST | `/api/auth/login` | No | Login with phone + PIN, returns JWT |
| POST | `/api/auth/verify-email` | No | Mark email as verified |
| POST | `/api/auth/verify-pin` | Yes | Verify 4-digit PIN for transactions |
| GET | `/api/auth/me` | Yes | Get current user profile |

### Investment

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/investment/purchase` | Yes | Buy fleet or share (type, quantity, totalPrice) |
| GET | `/api/investment/stats` | Yes | Get investment statistics |
| GET | `/api/investment/history` | Yes | List purchase history |

### Loans

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/loan/request` | Yes | Request a loan (amount, duration, interest, etc.) |
| GET | `/api/loan/:loanId` | Yes | Get loan details |

### Savings

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/savings/create` | Yes | Create a savings goal |
| GET | `/api/savings/list` | Yes | List all savings goals |
| GET | `/api/savings/:goalId` | Yes | Get specific goal |

### Payments

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/payment/withdraw` | Yes | Withdraw USDC/HBAR (toAccountId, amount) |
| GET | `/api/payment/balance` | Yes | Get wallet balance (USDC, HBAR) |
| GET | `/api/payment/transactions` | Yes | List transaction history |

### Deposits

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/onramp/webhook` | No | Flutterwave webhook receiver |
| POST | `/api/onramp/verify` | Yes | Verify and credit a deposit |

### AI Chat

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/api/ai/chat` | Yes | Send message, receive SSE streamed response |

### Health

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | No | Server status and Hedera configuration |

---

## Blockchain Integration

### Hedera Network

3rike uses three Hedera services:

1. **Hedera Token Service (HTS)** -- The 3RFT (3RIKE Fleet Token) is a fungible token minted when users purchase fleet or share investments. Token ID and state are persisted in `.hedera-state.json`.

2. **Hedera Consensus Service (HCS)** -- Three topics provide immutable audit trails for loans, investments, and savings. Every financial action submits a JSON message with a timestamp and returns a sequence number.

3. **Hedera Crypto/Token Transfers** -- USDC and HBAR transfers between user wallets and the operator account. Each new user gets a Hedera account created and funded by the operator, with automatic USDC token association.

### Mock Mode

If Hedera credentials are not configured or invalid, the backend falls back to mock mode with simulated transaction IDs. This allows development without a live testnet connection.

---

## Security

| Layer | Mechanism |
| --- | --- |
| Password & PIN | bcrypt hashing (12 salt rounds) |
| API Auth | JWT tokens with 7-day expiry |
| Transaction Auth | Server-side PIN verification before all financial operations |
| Data Encryption | Optional Zama TFHE homomorphic encryption for transaction amounts |
| Audit Trail | Immutable Hedera Consensus Service logs |
| Webhook Validation | Flutterwave webhook hash verification |
| Deposit Safety | Transaction deduplication via txId tracking |

---

## Database Models

| Model | Description |
| --- | --- |
| **User** | Account credentials, profile, Hedera account ID |
| **TokenBalance** | 3RFT token balance per user |
| **WalletBalance** | USDC and HBAR balance per user |
| **Transaction** | All financial activity (deposits, withdrawals, investments, etc.) |
| **Investment** | Fleet/share purchases with on-chain tx references |
| **Loan** | Loan requests with status tracking (pending/approved/repaid) |
| **SavingsGoal** | Savings plans with frequency and target amounts |

---

## Frontend Pages

| Route | Page | Description |
| --- | --- | --- |
| `/` | Landing | Public landing page |
| `/login` | Login | Phone + PIN authentication |
| `/create-account-rider` | Registration | Account creation with PIN setup |
| `/driver` | Dashboard | Main home with balance overview and quick actions |
| `/driver/3rikeAi` | AI Assistant | Chat interface with financial tools |
| `/driver/investment` | Investments | Purchase fleets/shares, view history |
| `/driver/loan` | Loans | Request loans, view terms |
| `/driver/savings` | Savings | Create and manage savings goals |
| `/driver/deposit` | Deposits | Fiat (Flutterwave) or direct crypto deposit |
| `/driver/withdraw/crypto` | Crypto Withdrawal | Send USDC/HBAR to external wallets |
| `/driver/withdraw/bank` | Bank Withdrawal | Transfer to linked bank accounts |
| `/driver/settings` | Settings | Profile, payment settings |
| `/driver/notification` | Notifications | Activity notifications |
| `/driver/verification` | KYC | Identity verification flow |

---

## Build for Production

```bash
# Backend
cd 3rike-backend
npm run build        # Compiles TypeScript to dist/
npm run start        # Runs compiled output

# Frontend
cd 3rike-frontend
npm run build        # TypeScript check + Vite production build to dist/
npm run preview      # Preview production build locally
```

---

## License

Proprietary. All rights reserved.
