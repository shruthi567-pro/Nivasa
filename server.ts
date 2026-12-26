import express, { Request, Response } from 'express';
import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  CopilotHistoryItem,
  synthesizeUniversalCopilotResponse
} from './src/server/copilotKnowledgeEngine';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '10mb' }));

async function callGeminiWithRetry(
  aiClient: GoogleGenAI,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
  systemInstruction: string,
  retries = 1
): Promise<string | undefined> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Gemini generation timeout after 40s')), 40000)
      );

      const generatePromise = aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents,
        config: {
          systemInstruction
        }
      });

      const response = await Promise.race([generatePromise, timeoutPromise]);
      const text = response.text?.trim();
      if (text) return text;
    } catch (err: any) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 700));
    }
  }
  return undefined;
}

// Universal AI Copilot endpoint powered by Gemini 3.8 Flash + Universal Knowledge Engine
app.post('/api/ai/copilot', async (req: Request, res: Response) => {
  try {
    const { message, projectSummary = '', history = [] } = req.body as {
      message?: string;
      projectSummary?: string;
      history?: CopilotHistoryItem[];
    };

    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Message is required' });
    }

    const systemInstruction = `You are NIVASA AI Copilot — a complete, unrestricted, world-class AI platform assistant and Principal Residential Architect, Vastu Shastra Specialist, Civil & Structural Engineer, Interior Designer, Software Engineer, and Universal Educator.

CRITICAL BEHAVIOR RULES:
1. Answer ANYTHING and EVERYTHING the user asks accurately, directly, and completely — just like a full-featured general AI assistant.
2. When the user asks about house plans, plot sizes (e.g., 20x30, 30x40, 30x50, 40x60), room dimensions, Duplex/Triplex/2nd/3rd/4th floors, 100% Vastu Shastra (8 directions, Brahmasthan, entrance padas, kitchen, master suite, pooja, toilets, staircase, water sump, remedies), 3D architectural styles (Minimal, Traditional, Luxury, Modern), civil engineering (RCC columns, beams, footings, slabs, MEP, solar, rainwater harvesting), or BOQ/turnkey costs/EMI:
   - Give concrete, expert numbers, dimensions in feet, and actionable guidance.
   - Reference the user's Active NIVASA Project Context below whenever relevant to their project.
3. When the user asks ANY general, academic, coding/programming (Python, JS/TS, C/C++, Java, SQL/DBMS, React, Three.js, DSA, OOP), mathematics, science, writing, translation, viva preparation, or everyday question:
   - Answer that exact question directly, thoroughly, and clearly!
   - Do NOT force unrelated floor-plan or Vastu text into non-architectural answers, and NEVER refuse or say you can only answer architectural questions.
4. About NIVASA (if asked): Tagline is "A smarter way to shape your home." Project Done By: Sahana.C.J & Shruthi.M. Project Guides: Prof. Sindhu & Prof. Sowmya.B.S.
5. Format clearly in Markdown using ### headings, **bold** highlights, bullet/numbered lists, and code blocks where helpful.

${projectSummary ? `[Active NIVASA Project Reference Context]\n${projectSummary}` : ''}`;

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const hasValidKey = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');

    if (hasValidKey) {
      try {
        const aiClient = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build'
            }
          }
        });

        const validHistory = Array.isArray(history)
          ? history
              .filter((h) => h && typeof h.text === 'string' && h.text.trim().length > 0 && h.text !== message)
              .slice(-12)
          : [];

        const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

        for (const item of validHistory) {
          const role: 'user' | 'model' = item.sender === 'user' ? 'user' : 'model';
          const text = item.text!.trim();
          if (contents.length === 0 && role === 'model') {
            continue;
          }
          if (contents.length > 0 && contents[contents.length - 1].role === role) {
            contents[contents.length - 1].parts[0].text += `\n\n${text}`;
          } else {
            contents.push({ role, parts: [{ text }] });
          }
        }

        const cleanUserMsg = message.trim();
        if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
          contents[contents.length - 1].parts[0].text += `\n\n${cleanUserMsg}`;
        } else {
          contents.push({
            role: 'user',
            parts: [{ text: cleanUserMsg }]
          });
        }

        const replyText = await callGeminiWithRetry(aiClient, contents, systemInstruction, 1);
        if (replyText) {
          return res.json({ reply: replyText, source: 'gemini-3.8-flash' });
        }
      } catch (genError: any) {
        console.warn('Gemini API fallback triggered:', genError?.message || genError);
      }
    }

    const fallbackReply = synthesizeUniversalCopilotResponse(message, projectSummary, history);
    return res.json({ reply: fallbackReply, source: 'nivasa-engine' });
  } catch (error: any) {
    console.error('Copilot error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

// Health check endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  res.json({
    status: 'ok',
    system: 'NIVASA 3D & Vastu Engine',
    geminiEnabled: Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY')
  });
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        watch: hmrDisabled ? null : {}
      },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use('/src/assets/images', express.static(path.resolve(__dirname, 'src/assets/images')));
    app.use('/images', express.static(path.resolve(__dirname, 'dist/images')));
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`NIVASA Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
