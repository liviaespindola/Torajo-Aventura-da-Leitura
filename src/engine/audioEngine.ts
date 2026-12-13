import { toPtBrAudioSyllable } from '../lib/ptbrPhonetics.ts';
import { syllabifyPtBr } from '../lib/ptbrSyllabifier.ts';
import type { WordItem } from '../types/pedagogy.ts';
import {
  isCharacterVoiceId,
  type CharacterVoiceId,
  type SpeechContextType,
} from './characterVoices.ts';

import {
  buildCharacterAudioKey,
  buildWordAudioKey,
  getCustomAudioUrl,
  resolveSyllableWavUrl,
} from './customAudioStore.ts';

export type { CharacterVoiceId, SpeechContextType } from './characterVoices.ts';

type SpeechMode = 'syllable' | 'word' | 'prompt';

export interface CharacterSpeechRequest {
  /** Personagem responsável pela fala. Obrigatório: sem ele, nada é falado. */
  characterId: CharacterVoiceId;
  text: string;
  context?: SpeechContextType;
  voiceConfig?: {
    slow?: boolean;
    interrupt?: boolean;
    wordId?: string;
    wordContext?: string;
    syllableIndex?: number;
    audioUrl?: string;
    useCharacterGreetingClip?: boolean;
  };
}

export interface PlaySyllableOptions {
  wordContext?: string;
  wordId?: string;
  syllableIndex?: number;
  characterId: CharacterVoiceId;
  audioUrl?: string;
  interrupt?: boolean;
}

export interface PlayWordOptions {
  wordId?: string;
  characterId: CharacterVoiceId;
  audioUrl?: string;
  slow?: boolean;
  interrupt?: boolean;
}

export interface PlayPromptOptions {
  characterId: CharacterVoiceId;
  context?: SpeechContextType;
  useCharacterGreetingClip?: boolean;
  interrupt?: boolean;
}

export interface AudioStatusInfo {
  hasCustomCharacterVoices: boolean;
  lastEngineUsed: 'custom' | 'character-tts' | 'missing-wav' | 'voice-unavailable' | 'none';
  ptBrNotice: string | null;
  strictSyllableWavOnly: boolean;
}

export interface ActiveSyllablePlayback {
  wordId?: string;
  word?: string;
  syllableIndex: number | null;
  syllableText?: string;
  hasWav?: boolean;
}

// v5: invalida áudios antigos em cache (PCM sem cabeçalho WAV / respostas inválidas).
const TTS_CACHE_NAME = 'torajo-ptbr-tts-v5';
const STRICT_WAV_STORAGE_KEY = 'torajo_strict_wav_syllables_v1';

function loadStrictWavDefault(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const stored = window.localStorage.getItem(STRICT_WAV_STORAGE_KEY);
    if (stored === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

/**
 * Serviço Centralizado de Áudio e Vozes dos Personagens (pt-BR):
 * - Todas as falas (explicações, instruções, dicas, feedbacks, perguntas, palavras e sílabas)
 *   passam por uma única estrutura centralizada (`speakWithCharacterVoice`).
 * - Prioridade absoluta aos arquivos WAV enviados pelo responsável (por sílaba, palavra ou personagem).
 * - Para vozes sintetizadas, utiliza EXCLUSIVAMENTE as vozes personalizadas dos personagens (/api/tts pt-BR).
 * - NUNCA substitui silenciosamente por voz robótica do navegador (`speechSynthesis`) nem por voz em inglês.
 * - Modo estrito de WAV para sílabas (padrão ATIVO): caso uma sílaba não possua WAV, NÃO inventa sua pronúncia.
 */
class AudioEngine {
  private volume = 0.95;
  private rate = 0.85;
  private currentAudio: HTMLAudioElement | null = null;
  private blobUrlCache = new Map<string, string>();
  private queue: Promise<void> = Promise.resolve();
  private queueGeneration = 0;
  private statusListeners = new Set<(status: AudioStatusInfo) => void>();
  private stepListeners = new Set<(step: ActiveSyllablePlayback) => void>();
  private status: AudioStatusInfo = {
    hasCustomCharacterVoices: true,
    lastEngineUsed: 'none',
    ptBrNotice: null,
    strictSyllableWavOnly: loadStrictWavDefault(),
  };

  public configure(volume: number, rate: number) {
    this.volume = Math.max(0.1, Math.min(1, volume));
    this.rate = Math.max(0.55, Math.min(1.15, rate));
  }

  public getSettings() {
    return { volume: this.volume, rate: this.rate };
  }

  public getStatus(): AudioStatusInfo {
    return { ...this.status };
  }

  public setStrictSyllableWavOnly(strict: boolean) {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STRICT_WAV_STORAGE_KEY, strict ? 'true' : 'false');
      } catch {
        // Ignora erro de localStorage
      }
    }
    this.emitStatus({
      strictSyllableWavOnly: strict,
      ptBrNotice: null,
    });
  }

  public subscribeStatus(cb: (status: AudioStatusInfo) => void): () => void {
    this.statusListeners.add(cb);
    cb(this.getStatus());
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  public subscribeActiveSyllableStep(cb: (step: ActiveSyllablePlayback) => void): () => void {
    this.stepListeners.add(cb);
    return () => {
      this.stepListeners.delete(cb);
    };
  }

  private emitStep(step: ActiveSyllablePlayback) {
    this.stepListeners.forEach((cb) => cb(step));
  }

  private emitStatus(partial: Partial<AudioStatusInfo>) {
    this.status = { ...this.status, ...partial };
    const snapshot = this.getStatus();
    this.statusListeners.forEach((cb) => cb(snapshot));
  }

  public stop() {
    this.queueGeneration += 1;
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.currentTime = 0;
      this.currentAudio = null;
    }
    this.emitStep({ syllableIndex: null });
  }

  private wait(ms: number, gen: number): Promise<void> {
    return new Promise((resolve) => {
      if (gen !== this.queueGeneration || ms <= 0) {
        resolve();
        return;
      }
      window.setTimeout(resolve, ms);
    });
  }

  private enqueue(task: (gen: number) => Promise<void>, interrupt = false): Promise<void> {
    if (interrupt) {
      this.stop();
    }
    const gen = this.queueGeneration;
    const next = this.queue.then(async () => {
      if (gen !== this.queueGeneration) return;
      try {
        await task(gen);
      } catch {
        // Mantém a fila ativa mesmo em erro transitório
      }
    });
    this.queue = next;
    return next;
  }

  private async playAudioSrc(
    src: string,
    slow: boolean,
    gen: number,
    mode: SpeechMode = 'prompt',
  ): Promise<void> {
    if (typeof Audio === 'undefined' || gen !== this.queueGeneration) return;
    return new Promise((resolve, reject) => {
      const audio = new Audio(src);
      audio.volume = this.volume;
      // Explicações, instruções, dicas, feedbacks e saudações tocam na
      // velocidade natural da voz do personagem. A velocidade de pronúncia
      // configurada vale só para palavras e sílabas; aplicar o alongamento
      // às falas longas é o que deixava a explicação robótica.
      audio.playbackRate =
        mode === 'prompt'
          ? 1
          : slow
            ? Math.max(0.75, this.rate)
            : Math.min(1.06, this.rate + 0.1);
      if ('preservesPitch' in audio) {
        (audio as HTMLAudioElement & { preservesPitch: boolean }).preservesPitch = true;
      }
      this.currentAudio = audio;
      const cleanup = () => {
        if (this.currentAudio === audio) {
          this.currentAudio = null;
        }
      };
      audio.onended = () => {
        cleanup();
        resolve();
      };
      audio.onpause = () => {
        if (gen !== this.queueGeneration) {
          cleanup();
          resolve();
        }
      };
      audio.onerror = () => {
        cleanup();
        reject(new Error('Audio element playback failed'));
      };
      audio.play().catch((err) => {
        cleanup();
        reject(err);
      });
    });
  }

  private async fetchOrCachedTtsUrl(
    text: string,
    mode: SpeechMode,
    context?: SpeechContextType,
    wordContext?: string,
    syllableIndex?: number,
    characterId?: CharacterVoiceId,
  ): Promise<string> {
    const cleanText = text.trim();
    if (!isCharacterVoiceId(characterId)) {
      throw new Error('Personagem da fala não identificado');
    }
    const charKey = characterId;
    const ctxType = context ?? (mode === 'syllable' ? 'syllable' : mode === 'word' ? 'word' : 'greeting');
    const ctxKey = wordContext?.trim().toUpperCase() ?? '';
    const idxKey = typeof syllableIndex === 'number' ? String(syllableIndex) : '';
    const phoneticCue =
      mode === 'syllable'
        ? toPtBrAudioSyllable(cleanText, wordContext, syllableIndex)
        : cleanText.toLowerCase();
    const cacheKey = `${charKey}:${mode}:${ctxType}:${ctxKey}:${idxKey}:${phoneticCue}`;

    const memUrl = this.blobUrlCache.get(cacheKey);
    if (memUrl) return memUrl;

    const syntheticCacheUrl = `/__tts_cache_v5__/${encodeURIComponent(cacheKey)}`;
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(TTS_CACHE_NAME);
        const cachedResp = await cache.match(syntheticCacheUrl);
        if (cachedResp) {
          const blob = await cachedResp.blob();
          const url = URL.createObjectURL(blob);
          this.blobUrlCache.set(cacheKey, url);
          return url;
        }
      } catch {
        // Ignora erro de CacheStorage
      }
    }

    const requestBody = JSON.stringify({
      text: cleanText,
      mode,
      context: ctxType,
      wordContext,
      syllableIndex,
      characterId: charKey,
    });

    let resp = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: requestBody,
    });

    if (!resp.ok && resp.status >= 500) {
      await new Promise((r) => window.setTimeout(r, 250));
      resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: requestBody,
      });
    }

    if (!resp.ok) {
      throw new Error(`TTS HTTP ${resp.status}`);
    }

    // Se o app estiver hospedado sem o servidor de voz, /api/tts pode
    // devolver a página HTML do app com status 200. Isso nunca pode ser
    // tratado (nem guardado em cache) como se fosse a voz do personagem.
    const contentType = resp.headers.get('content-type') ?? '';
    if (!contentType.toLowerCase().startsWith('audio/')) {
      throw new Error(`TTS devolveu conteúdo não-áudio (${contentType || 'sem tipo'})`);
    }

    const blob = await resp.blob();
    if (blob.size === 0) {
      throw new Error('TTS devolveu áudio vazio');
    }
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(TTS_CACHE_NAME);
        await cache.put(
          syntheticCacheUrl,
          new Response(blob, { headers: { 'Content-Type': 'audio/wav' } }),
        );
      } catch {
        // Ignora limite de cota
      }
    }

    const url = URL.createObjectURL(blob);
    this.blobUrlCache.set(cacheKey, url);
    return url;
  }

  private async resolveUploadedClipUrl(params: {
    mode: SpeechMode;
    text: string;
    wordId?: string;
    syllableIndex?: number;
    characterId?: CharacterVoiceId;
    useCharacterGreetingClip?: boolean;
    explicitAudioUrl?: string;
  }): Promise<string | null> {
    if (params.explicitAudioUrl) return params.explicitAudioUrl;

    if (params.mode === 'syllable') {
      const wavUrl = await resolveSyllableWavUrl(
        params.text,
        params.wordId,
        params.syllableIndex,
      );
      if (wavUrl) return wavUrl;
    }

    if (params.mode === 'word' && params.wordId) {
      const clip = await getCustomAudioUrl(buildWordAudioKey(params.wordId));
      if (clip) return clip;
    }

    if (params.mode === 'prompt' && params.useCharacterGreetingClip && params.characterId) {
      const clip = await getCustomAudioUrl(buildCharacterAudioKey(params.characterId));
      if (clip) return clip;
    }

    return null;
  }

  private async runClip(
    params: {
      text: string;
      mode: SpeechMode;
      context?: SpeechContextType;
      slow: boolean;
      wordContext?: string;
      wordId?: string;
      syllableIndex?: number;
      characterId?: CharacterVoiceId;
      useCharacterGreetingClip?: boolean;
      audioUrl?: string;
    },
    gen: number,
  ): Promise<{ playedFromWav: boolean }> {
    if (gen !== this.queueGeneration) return { playedFromWav: false };

    if (!isCharacterVoiceId(params.characterId)) {
      // Fallback seguro: sem personagem identificado, nenhuma voz genérica
      // (e nenhuma voz de outro personagem) é usada no lugar.
      this.emitStatus({
        hasCustomCharacterVoices: false,
        lastEngineUsed: 'voice-unavailable',
        ptBrNotice:
          'A fala não foi reproduzida porque o personagem responsável não foi identificado. Nenhuma voz genérica substituta foi usada.',
      });
      return { playedFromWav: false };
    }
    const resolvedCharacter: CharacterVoiceId = params.characterId;

    const customSrc = await this.resolveUploadedClipUrl({
      mode: params.mode,
      text: params.text,
      wordId: params.wordId,
      syllableIndex: params.syllableIndex,
      characterId: resolvedCharacter,
      useCharacterGreetingClip: params.useCharacterGreetingClip,
      explicitAudioUrl: params.audioUrl,
    });

    if (customSrc && gen === this.queueGeneration) {
      try {
        await this.playAudioSrc(customSrc, params.slow, gen, params.mode);
        this.emitStatus({ lastEngineUsed: 'custom', ptBrNotice: null });
        return { playedFromWav: true };
      } catch {
        // Se o WAV falhar ao decodificar, segue a regra abaixo
      }
    }

    // Regra estrita para sílabas: caso não possua arquivo WAV enviado, NÃO inventar pronúncia.
    if (params.mode === 'syllable' && this.status.strictSyllableWavOnly) {
      const cleanSyl = params.text.trim().toUpperCase();
      this.emitStatus({
        lastEngineUsed: 'missing-wav',
        ptBrNotice: `A sílaba "${cleanSyl}" não possui arquivo WAV enviado. Pronúncia não inventada — envie o arquivo .wav na tela Conferência.`,
      });
      await this.wait(360, gen);
      return { playedFromWav: false };
    }

    try {
      const ttsUrl = await this.fetchOrCachedTtsUrl(
        params.text,
        params.mode,
        params.context,
        params.wordContext,
        params.syllableIndex,
        resolvedCharacter,
      );
      if (gen !== this.queueGeneration) return { playedFromWav: false };
      await this.playAudioSrc(ttsUrl, params.slow, gen, params.mode);
      this.emitStatus({
        hasCustomCharacterVoices: true,
        lastEngineUsed: 'character-tts',
        ptBrNotice: null,
      });
      return { playedFromWav: false };
    } catch {
      if (gen !== this.queueGeneration) return { playedFromWav: false };
      // Tratamento seguro de falha: NUNCA substitui por voz robótica do navegador.
      this.emitStatus({
        hasCustomCharacterVoices: false,
        lastEngineUsed: 'voice-unavailable',
        ptBrNotice:
          'A voz do personagem não pôde ser reproduzida agora (verifique a conexão ou os arquivos WAV na aba Conferência). Nenhuma voz robótica substituta foi usada.',
      });
      return { playedFromWav: false };
    }
  }

  /**
   * Função central unificada de áudio do aplicativo.
   * Todas as falas (explicações, instruções, dicas, perguntas, feedbacks, palavras e sílabas)
   * passam por este método para preservar sempre a voz personalizada do personagem em pt-BR.
   */
  public speakWithCharacterVoice(request: CharacterSpeechRequest): Promise<void> {
    const context = request.context ?? 'explanation';
    const characterId = request.characterId;
    const cfg = request.voiceConfig ?? {};

    if (context === 'syllable') {
      return this.playSyllable(request.text, {
        characterId,
        wordContext: cfg.wordContext,
        wordId: cfg.wordId,
        syllableIndex: cfg.syllableIndex,
        audioUrl: cfg.audioUrl,
        interrupt: cfg.interrupt,
      });
    }

    if (context === 'word') {
      return this.playWord(request.text, {
        characterId,
        wordId: cfg.wordId,
        audioUrl: cfg.audioUrl,
        slow: cfg.slow,
        interrupt: cfg.interrupt,
      });
    }

    return this.enqueue(
      async (gen) => {
        await this.runClip(
          {
            text: request.text,
            mode: 'prompt',
            context,
            slow: Boolean(cfg.slow),
            characterId,
            useCharacterGreetingClip: cfg.useCharacterGreetingClip,
            audioUrl: cfg.audioUrl,
          },
          gen,
        );
      },
      cfg.interrupt ?? false,
    );
  }

  public playSyllable(syllable: string, opts: PlaySyllableOptions): Promise<void> {
    return this.enqueue(
      async (gen) => {
        const hasWav = Boolean(
          opts.audioUrl ||
            (await resolveSyllableWavUrl(syllable, opts.wordId, opts.syllableIndex)),
        );
        this.emitStep({
          wordId: opts.wordId,
          word: opts.wordContext,
          syllableIndex: opts.syllableIndex ?? 0,
          syllableText: syllable,
          hasWav,
        });
        await this.runClip(
          {
            text: syllable,
            mode: 'syllable',
            context: 'syllable',
            slow: false,
            wordContext: opts.wordContext,
            wordId: opts.wordId,
            syllableIndex: opts.syllableIndex,
            characterId: opts.characterId,
            audioUrl: opts.audioUrl,
          },
          gen,
        );
        if (gen === this.queueGeneration) {
          this.emitStep({ syllableIndex: null });
        }
      },
      opts.interrupt ?? false,
    );
  }

  public playWord(word: string, opts: PlayWordOptions): Promise<void> {

    return this.enqueue(
      async (gen) => {
        await this.runClip(
          {
            text: word,
            mode: 'word',
            context: 'word',
            slow: Boolean(opts.slow),
            wordId: opts.wordId,
            characterId: opts.characterId,
            audioUrl: opts.audioUrl,
          },
          gen,
        );
      },
      opts.interrupt ?? false,
    );
  }

  /**
   * Separa a palavra pelas regras oficiais do português brasileiro e reproduz cada sílaba
   * individualmente na ordem correta usando exclusivamente os arquivos WAV enviados
   * (sem acrescentar letras/consoantes e sem inventar pronúncias faltantes).
   */
  public playSyllablesThenWord(
    wordItem: Pick<WordItem, 'id' | 'word' | 'syllables' | 'audioUrl' | 'syllableAudioUrls'>,
    characterId: CharacterVoiceId,
    interrupt = false,
  ): Promise<void> {
    const officialSyllables =
      wordItem.syllables && wordItem.syllables.length > 0
        ? wordItem.syllables
        : syllabifyPtBr(wordItem.word).syllables;
    const resolvedChar = characterId;

    return this.enqueue(async (gen) => {
      for (let i = 0; i < officialSyllables.length; i++) {
        if (gen !== this.queueGeneration) return;
        const syl = officialSyllables[i];
        const hasWav = Boolean(
          wordItem.syllableAudioUrls?.[i] ||
            (await resolveSyllableWavUrl(syl, wordItem.id, i)),
        );
        this.emitStep({
          wordId: wordItem.id,
          word: wordItem.word,
          syllableIndex: i,
          syllableText: syl,
          hasWav,
        });
        await this.runClip(
          {
            text: syl,
            mode: 'syllable',
            context: 'syllable',
            slow: false,
            wordContext: wordItem.word,
            wordId: wordItem.id,
            syllableIndex: i,
            characterId: resolvedChar,
            audioUrl: wordItem.syllableAudioUrls?.[i],
          },
          gen,
        );
        await this.wait(140, gen);
      }

      if (gen !== this.queueGeneration) return;
      this.emitStep({ syllableIndex: null });

      const customWordClip =
        wordItem.audioUrl || (await getCustomAudioUrl(buildWordAudioKey(wordItem.id)));
      if (customWordClip || !this.status.strictSyllableWavOnly) {
        await this.wait(120, gen);
        await this.runClip(
          {
            text: wordItem.word,
            mode: 'word',
            context: 'word',
            slow: false,
            wordId: wordItem.id,
            characterId: resolvedChar,
            audioUrl: wordItem.audioUrl,
          },
          gen,
        );
      }
    }, interrupt);
  }

  public playPrompt(sentence: string, opts: PlayPromptOptions): Promise<void> {
    return this.speakWithCharacterVoice({
      characterId: opts.characterId,
      text: sentence,
      context: opts.context ?? 'explanation',
      voiceConfig: {
        useCharacterGreetingClip: opts.useCharacterGreetingClip,
        interrupt: opts.interrupt,
      },
    });
  }
}

export const audioEngine = new AudioEngine();
