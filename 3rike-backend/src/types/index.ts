export interface Investment {
  id: string;
  userId: string;
  type: 'fleet' | 'share';
  quantity: number;
  totalPrice: number;
  tokensMinted: number;
  txId: string;
  topicSequenceNumber: number;
  createdAt: string;
}

export interface UserStats {
  fleets: { owned: number; active: number; completed: number };
  shares: { owned: number; active: number; completed: number };
}

export interface Loan {
  id: string;
  userId: string;
  amount: number;
  duration: number;
  interest: number;
  processingFee: number;
  totalPayback: number;
  currencySymbol: string;
  dueDate: string;
  status: 'pending' | 'approved' | 'repaid';
  txId: string;
  topicSequenceNumber: number;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  userId: string;
  reason: string;
  targetAmount: number;
  saveAmount: number;
  frequency: string;
  preferredDay: string;
  savingsMode: 'automatic' | 'manual';
  startDate: string;
  endDate: string;
  txId: string;
  topicSequenceNumber: number;
  createdAt: string;
}

export interface HederaState {
  tokenId: string | null;
  loanTopicId: string | null;
  investmentTopicId: string | null;
  savingsTopicId: string | null;
}

export interface WithdrawRequest {
  userId: string;
  toAccountId: string;
  amount: number;
  chain: string;
}
