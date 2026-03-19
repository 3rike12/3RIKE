import { Router, Response } from 'express';
import { authMiddleware, AuthRequest } from '../middleware/auth.js';
import { prisma } from '../lib/prisma.js';
import { getModel, buildSystemPrompt, executeTool, type Content } from '../services/ai.service.js';

const router = Router();

router.use(authMiddleware);

// POST /api/ai/chat
router.post('/chat', async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { message, history } = req.body as { message: string; history: Content[] };

  if (!message) {
    res.status(400).json({ success: false, error: 'Message is required' });
    return;
  }

  // SSE headers
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (data: Record<string, unknown>) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true, email: true, phone: true },
    });

    if (!user) {
      send({ type: 'error', content: 'User not found' });
      send({ type: 'done' });
      res.end();
      return;
    }

    const model = getModel();
    const systemPrompt = buildSystemPrompt(user);

    const chat = model.startChat({
      history: history || [],
      systemInstruction: { role: 'user', parts: [{ text: systemPrompt }] },
    });

    // Send message and handle function calling loop
    let result = await chat.sendMessage(message);
    let response = result.response;

    // Function call loop: keep executing tools until we get a text response
    while (response.functionCalls() && response.functionCalls()!.length > 0) {
      const functionCalls = response.functionCalls()!;
      const toolResults = [];

      for (const fc of functionCalls) {
        send({ type: 'tool_call', name: fc.name });

        try {
          const toolResult = await executeTool(fc.name, (fc.args as Record<string, unknown>) || {}, userId);
          toolResults.push({
            functionResponse: {
              name: fc.name,
              response: toolResult as object,
            },
          });
        } catch (err) {
          toolResults.push({
            functionResponse: {
              name: fc.name,
              response: { error: err instanceof Error ? err.message : 'Tool execution failed' },
            },
          });
        }
      }

      // Feed results back to Gemini
      result = await chat.sendMessage(toolResults);
      response = result.response;
    }

    // Send text response
    const text = response.text();
    if (text) {
      send({ type: 'text', content: text });
    }

    send({ type: 'done' });
  } catch (err) {
    console.error('[AI] Chat error:', err);
    send({ type: 'error', content: err instanceof Error ? err.message : 'An error occurred' });
    send({ type: 'done' });
  }

  res.end();
});

export default router;
