const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const TOKEN_KEY = '3rike_token';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_URL}${path}`, {
    headers,
    ...options,
  });
  const data = await res.json();
  if (!data.success) throw new Error(data.error || 'Request failed');
  return data.data;
}

export const api = {
  auth: {
    register: (body: {
      firstName: string;
      lastName: string;
      email?: string;
      phone: string;
      password: string;
      pin: string;
    }) =>
      request<{ userId: string; emailSent: boolean; message: string }>(
        '/auth/register',
        { method: 'POST', body: JSON.stringify(body) }
      ),

    login: (body: { phone: string; pin: string }) =>
      request<{
        token: string;
        user: {
          id: string;
          firstName: string;
          lastName: string;
          email: string | null;
          phone: string;
          emailVerified: boolean;
          hederaAccountId: string | null;
        };
      }>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),

    verifyEmail: (email: string) =>
      request<{ message: string }>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),

    verifyPin: (pin: string) =>
      request<{ message: string }>('/auth/verify-pin', {
        method: 'POST',
        body: JSON.stringify({ pin }),
      }),

    me: () =>
      request<{
        id: string;
        firstName: string;
        lastName: string;
        email: string | null;
        phone: string;
        emailVerified: boolean;
        hederaAccountId: string | null;
      }>('/auth/me'),
  },

  investment: {
    purchase: (body: { type: 'fleet' | 'share'; quantity: number; totalPrice: number }) =>
      request<{
        investmentId: string;
        txId: string;
        tokensMinted: number;
        topicSequenceNumber: number;
        hcsTxId: string;
      }>('/investment/purchase', { method: 'POST', body: JSON.stringify(body) }),

    stats: () =>
      request<{
        fleets: { owned: number; active: number; completed: number };
        shares: { owned: number; active: number; completed: number };
        tokenBalance: number;
      }>('/investment/stats'),

    history: () =>
      request<Array<{
        id: string;
        type: 'fleet' | 'share';
        quantity: number;
        totalPrice: number;
        tokensMinted: number;
        txId: string;
        createdAt: string;
      }>>('/investment/history'),
  },

  payment: {
    withdraw: (body: { toAccountId: string; amount: number; chain?: string; currency?: string }) =>
      request<{ txId: string; amount: number; topicSequenceNumber: number }>(
        '/payment/withdraw',
        { method: 'POST', body: JSON.stringify(body) }
      ),

    balance: () =>
      request<{ usdc: number; hbar: number; accountId: string; tokenId: string; userId: string }>(
        '/payment/balance'
      ),

    transactions: () =>
      request<Array<{
        id: string;
        type: string;
        amount: number;
        direction: string;
        txId: string | null;
        memo: string | null;
        createdAt: string;
      }>>('/payment/transactions'),
  },

  loan: {
    request: (body: {
      amount: number;
      duration: number;
      interest: number;
      totalPayback: number;
      currencySymbol: string;
      dueDate: string;
    }) =>
      request<{ loanId: string; txId: string; topicSequenceNumber: number }>(
        '/loan/request',
        { method: 'POST', body: JSON.stringify(body) }
      ),

    get: (loanId: string) =>
      request<{
        id: string;
        amount: number;
        status: string;
        txId: string;
        topicSequenceNumber: number;
      }>(`/loan/${loanId}`),
  },

  savings: {
    create: (body: {
      reason: string;
      targetAmount: string;
      saveAmount: string;
      frequency: string;
      preferredDay: string;
      savingsMode: 'automatic' | 'manual';
      startDate: string;
      endDate: string;
    }) =>
      request<{ goalId: string; txId: string; topicSequenceNumber: number }>(
        '/savings/create',
        { method: 'POST', body: JSON.stringify(body) }
      ),

    list: () =>
      request<Array<{
        id: string;
        reason: string;
        targetAmount: number;
        saveAmount: number;
        frequency: string;
        preferredDay: string;
        savingsMode: string;
        startDate: string;
        endDate: string;
        txId: string;
        createdAt: string;
      }>>('/savings/list'),
  },

  onramp: {
    verify: (body: { transactionId: number; amount: number }) =>
      request<{ txId: string; amount: number }>('/onramp/verify', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
  },

  ai: {
    chat: (message: string, history: { role: string; parts: { text: string }[] }[]): Promise<Response> => {
      const token = localStorage.getItem(TOKEN_KEY);
      return fetch(`${API_URL}/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message, history }),
      });
    },
  },

  notifications: {
    list: (category?: string) =>
      request<Array<{
        id: string;
        title: string;
        message: string;
        type: string;
        category: string;
        amount: number | null;
        read: boolean;
        createdAt: string;
      }>>(`/notifications${category ? `?category=${category}` : ''}`),
    markRead: (id: string) =>
      request(`/notifications/${id}/read`, { method: 'PATCH' }),
    markAllRead: () =>
      request('/notifications/read-all', { method: 'PATCH' }),
  },

  health: () => request<{ status: string }>('/health'),
};
