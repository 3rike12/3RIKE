import { useState, useRef, useCallback } from 'react';
import type { ChatMessage, DisplayMessage } from '@/lib/types/chat';
import { api } from '@/lib/api';

const toolLabels: Record<string, string> = {
  getBalance: 'Checking your balance...',
  getTransactions: 'Fetching transactions...',
  getInvestments: 'Loading investments...',
  getSavingsGoals: 'Loading savings goals...',
  getLoans: 'Loading loans...',
  transferFunds: 'Processing transfer...',
  purchaseInvestment: 'Processing investment...',
  createSavingsGoal: 'Creating savings goal...',
  requestLoan: 'Processing loan request...',
};

export function useAiChat() {
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const historyRef = useRef<ChatMessage[]>([]);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: DisplayMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    };

    const assistantId = crypto.randomUUID();
    const assistantMsg: DisplayMessage = {
      id: assistantId,
      role: 'model',
      content: '',
      timestamp: new Date(),
      isLoading: true,
    };

    setMessages(prev => [...prev, userMsg, assistantMsg]);
    setIsLoading(true);

    try {
      const response = await api.ai.chat(text, historyRef.current);
      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response stream');

      const decoder = new TextDecoder();
      let buffer = '';
      let fullText = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const data = JSON.parse(line.slice(6));

            if (data.type === 'tool_call') {
              const label = toolLabels[data.name] || 'Processing...';
              setMessages(prev =>
                prev.map(m =>
                  m.id === assistantId
                    ? { ...m, toolCall: label }
                    : m
                )
              );
            } else if (data.type === 'text') {
              fullText += data.content;
              setMessages(prev =>
                prev.map(m =>
                  m.id === assistantId
                    ? { ...m, content: fullText, isLoading: false, toolCall: undefined }
                    : m
                )
              );
            } else if (data.type === 'error') {
              setMessages(prev =>
                prev.map(m =>
                  m.id === assistantId
                    ? { ...m, content: data.content || 'Something went wrong.', isLoading: false, toolCall: undefined }
                    : m
                )
              );
            }
          } catch {
            // skip malformed JSON lines
          }
        }
      }

      // Update history for next request
      historyRef.current = [
        ...historyRef.current,
        { role: 'user', parts: [{ text }] },
        { role: 'model', parts: [{ text: fullText }] },
      ];
    } catch (err) {
      setMessages(prev =>
        prev.map(m =>
          m.id === assistantId
            ? {
                ...m,
                content: err instanceof Error ? err.message : 'Failed to get response.',
                isLoading: false,
                toolCall: undefined,
              }
            : m
        )
      );
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  const clearChat = useCallback(() => {
    setMessages([]);
    historyRef.current = [];
  }, []);

  return { messages, isLoading, sendMessage, clearChat };
}
