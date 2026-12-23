import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const TRANSLATION_SCHEMA = {
  type: 'object',
  properties: {
    problem: { type: 'string' },
    solution: { type: 'string' },
    challenges: { type: 'string' },
    translated: { type: 'boolean' },
    detectedLanguage: { type: 'string' }
  },
  required: ['problem', 'solution', 'challenges', 'translated', 'detectedLanguage']
};

function createGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Translation service is not configured on the server (missing GEMINI_API_KEY).');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '128kb' }));

  app.get('/q', (_req, res) => {
    res.redirect(302, '/?q=1');
  });

  app.post('/api/translate-kaizen', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({ error: 'Invalid request payload.' });
        return;
      }

      const rawProblem = typeof body.problem === 'string' ? body.problem.trim() : '';
      const rawSolution = typeof body.solution === 'string' ? body.solution.trim() : '';
      const rawChallenges = typeof body.challenges === 'string' ? body.challenges.trim() : '';

      if (!rawProblem || !rawSolution) {
        res.status(400).json({ error: 'Problem and solution descriptions are required.' });
        return;
      }

      if (rawProblem.length > 10000 || rawSolution.length > 10000 || rawChallenges.length > 5000) {
        res.status(400).json({ error: 'One or more description fields exceed the allowed length.' });
        return;
      }

      const ai = createGenAIClient();

      const systemInstruction = [
        'You are a professional industrial engineering translator for a Pakistani furniture and foam manufacturing company (Master Group of Industries).',
        'Convert any Urdu script (اردو), Roman Urdu (e.g., "machine mein oil leak ho raha tha"), or mixed Urdu-English text in the provided Kaizen fields into clear, accurate, concise, context-aware professional English.',
        'Keep technical terms, machine names, measurements, numbers, PKR values, and department names accurate.',
        'If a field is already written purely in clear English, preserve its meaning and lightly polish grammar only if needed without changing technical details.',
        'If a field is empty (such as challenges), return an empty string for that field.',
        'Set translated to true if any Urdu script or Roman Urdu was converted into English; otherwise false.',
        'Set detectedLanguage to one of: "English", "Urdu", "Roman Urdu", or "Mixed".',
        'Respond strictly in JSON matching the requested schema.'
      ].join(' ');

      const inputPayload = JSON.stringify({
        problem: rawProblem,
        solution: rawSolution,
        challenges: rawChallenges
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Translate and normalize these Kaizen submission fields to English while preserving exact industrial context:\n${inputPayload}`,
        system_instruction: systemInstruction,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: TRANSLATION_SCHEMA
        }
      });

      const outputText = interaction.output_text;
      if (!outputText) {
        res.status(502).json({ error: 'Translation service returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(outputText) as {
        problem?: string;
        solution?: string;
        challenges?: string;
        translated?: boolean;
        detectedLanguage?: string;
      };

      res.json({
        problem: (typeof parsed.problem === 'string' && parsed.problem.trim()
          ? parsed.problem.trim()
          : rawProblem
        ).slice(0, 10000),
        solution: (typeof parsed.solution === 'string' && parsed.solution.trim()
          ? parsed.solution.trim()
          : rawSolution
        ).slice(0, 10000),
        challenges: (typeof parsed.challenges === 'string'
          ? parsed.challenges.trim()
          : rawChallenges
        ).slice(0, 5000),
        translated: Boolean(parsed.translated),
        detectedLanguage: typeof parsed.detectedLanguage === 'string' ? parsed.detectedLanguage : 'English'
      });
    } catch (err) {
      console.error('Kaizen translation error:', err instanceof Error ? err.message : String(err));
      const status = err instanceof Error && err.message.includes('GEMINI_API_KEY') ? 503 : 500;
      res.status(status).json({
        error:
          err instanceof Error
            ? err.message
            : 'Unable to translate description right now. Please try again.'
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    // Self-destruct any previously installed vite-plugin-pwa dev service worker
    app.get('/dev-sw.js', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.send(`
        self.addEventListener('install', () => self.skipWaiting());
        self.addEventListener('activate', (event) => {
          event.waitUntil((async () => {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
            await self.registration.unregister();
            const clients = await self.clients.matchAll({ type: 'window' });
            clients.forEach((c) => c.navigate(c.url));
          })());
        });
      `);
    });

    // No-op /@vite/client stub so any stale cached HTML never opens a blocked HMR WebSocket
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.send(`
        export function createHotContext() {
          return {
            accept() {}, acceptExports() {}, dispose() {}, prune() {},
            invalidate() {}, on() {}, off() {}, send() {}, data: {}
          };
        }
        export function updateStyle() {}
        export function removeStyle() {}
        export function injectQuery(url) { return url; }
        export class ErrorOverlay {}
      `);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
