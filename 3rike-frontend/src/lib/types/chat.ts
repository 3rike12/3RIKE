/** Gemini-format message for API history */
export interface ChatMessage {
  role: 'user' | 'model';
  parts: { text: string }[];
}

/** Display message for UI rendering */
export interface DisplayMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: Date;
  isLoading?: boolean;
  toolCall?: string;
}
