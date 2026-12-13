import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  getChildStateForUid,
  getOrCreateUser,
  resetChildStateForUid,
  saveChildStateForUid,
} from './src/db/queries.ts';
import { synthesizePtBrWav, type TtsMode } from './src/lib/gemini-tts.ts';
import {
  isCharacterVoiceId,
  isSpeechContext,
} from './src/engine/characterVoices.ts';
import type { AppState } from './src/types/pedagogy.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3000;

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/tts', async (req, res) => {
    try {
      const body = req.body as {
        text?: unknown;
        mode?: unknown;
        context?: unknown;
        wordContext?: unknown;
        syllableIndex?: unknown;
        characterId?: unknown;
      };
      const text = typeof body?.text === 'string' ? body.text.trim() : '';
      // Modo, contexto e personagem são validados no registro central.
      // Nada cai silenciosamente num padrão genérico ou na voz de outro
      // personagem: pedido inválido é recusado.
      if (body?.mode !== 'syllable' && body?.mode !== 'word' && body?.mode !== 'prompt') {
        res.status(400).json({ error: 'Invalid TTS mode' });
        return;
      }
      const mode: TtsMode = body.mode;
      if (body?.context !== undefined && !isSpeechContext(body.context)) {
        res.status(400).json({ error: 'Invalid TTS context' });
        return;
      }
      const context = isSpeechContext(body?.context) ? body.context : undefined;
      const wordContext =
        typeof body?.wordContext === 'string' ? body.wordContext.trim().slice(0, 60) : undefined;
      const syllableIndex =
        typeof body?.syllableIndex === 'number' && Number.isFinite(body.syllableIndex)
          ? body.syllableIndex
          : undefined;
      if (!isCharacterVoiceId(body?.characterId)) {
        res.status(400).json({ error: 'Invalid or missing characterId' });
        return;
      }
      const characterId = body.characterId;

      if (!text || text.length > 800) {
        res.status(400).json({ error: 'Invalid TTS text' });
        return;
      }

      const wav = await synthesizePtBrWav({
        text,
        mode,
        context,
        wordContext,
        syllableIndex,
        characterId,
      });
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(wav);
    } catch (error: unknown) {
      console.error('TTS synthesis failed:', error);
      const message = error instanceof Error ? error.message : 'TTS failed';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      await getOrCreateUser(uid, email);
      const state = await getChildStateForUid(uid);
      res.json({ state });
    } catch (error: unknown) {
      console.error('Failed to load child state:', error);
      const message = error instanceof Error ? error.message : 'Failed to load state';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const body = req.body as { state?: AppState };
      if (!body || !body.state || typeof body.state !== 'object' || !body.state.profile) {
        res.status(400).json({ error: 'Invalid state payload' });
        return;
      }

      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const result = await saveChildStateForUid(uid, email, body.state);
      res.json(result);
    } catch (error: unknown) {
      console.error('Failed to save child state:', error);
      const message = error instanceof Error ? error.message : 'Failed to save state';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/state', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      await resetChildStateForUid(uid);
      res.json({ ok: true });
    } catch (error: unknown) {
      console.error('Failed to reset child state:', error);
      const message = error instanceof Error ? error.message : 'Failed to reset state';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
