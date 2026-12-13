import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type { TorajoCharacterId } from '../types/pedagogy.ts';
import { resolveSyllablePhonetics } from './ptbrPhonetics.ts';

export type TtsMode = 'syllable' | 'word' | 'prompt';
export type SpeechContextType =
  | 'explanation'
  | 'instruction'
  | 'feedback'
  | 'hint'
  | 'question'
  | 'word'
  | 'syllable'
  | 'greeting';

export interface TtsSynthesisRequest {
  text: string;
  mode: TtsMode;
  context?: SpeechContextType;
  wordContext?: string;
  syllableIndex?: number;
  characterId?: TorajoCharacterId;
}

const ttsAi = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const DISK_CACHE_DIR = path.resolve(process.cwd(), '.tts-cache');
const wavCache = new Map<string, Buffer>();
const MAX_CACHE_ITEMS = 400;

interface CharacterVoiceProfile {
  voiceName: 'Puck' | 'Kore' | 'Zephyr' | 'Fenrir' | 'Charon';
  personaStyle: string;
}

/**
 * Perfis vocais consistentes em Português do Brasil (pt-BR) para cada personagem,
 * mantendo identidade própria em explicações, instruções, dicas, feedbacks e palavras.
 */
const CHARACTER_VOICE_PROFILES: Record<TorajoCharacterId, CharacterVoiceProfile> = {
  torajo: {
    voiceName: 'Puck',
    personaStyle:
      'Voz jovem masculina, divertida, expressiva, levemente travessa e acolhedora (sotaque 100% nativo do Brasil, pt-BR), guiando uma criança com entusiasmo natural',
  },
  zulmi: {
    voiceName: 'Zephyr',
    personaStyle:
      'Voz feminina doce, expressiva, criativa e sorridente (pt-BR), paciente, calorosa e carinhosa',
  },
  pessy: {
    voiceName: 'Kore',
    personaStyle:
      'Voz feminina curiosa, alegre, clara e divertida (pt-BR), com energia leve de descoberta e investigação',
  },
  morajo: {
    voiceName: 'Fenrir',
    personaStyle:
      'Voz curiosa, esperta e amigável com personalidade de detetive atento (pt-BR), dicção clara, firme e encorajadora',
  },
  linn: {
    voiceName: 'Zephyr',
    personaStyle:
      'Voz feminina suave, acolhedora, delicada e pausada (pt-BR), transmitindo calma e carinho para a criança, sem pressa',
  },
  azedo: {
    voiceName: 'Charon',
    personaStyle:
      'Voz masculina firme, carismática, vibrante e bem-humorada (pt-BR), animando a criança com confiança e alegria',
  },
  margo: {
    voiceName: 'Kore',
    personaStyle:
      'Voz feminina animada, expressiva, brincalhona e calorosa (pt-BR), celebrando cada conquista com entusiasmo infantil',
  },
  jay: {
    voiceName: 'Charon',
    personaStyle:
      'Voz masculina confiante, amigável, clara e descontraída (pt-BR)',
  },
  abel: {
    voiceName: 'Charon',
    personaStyle:
      'Voz calma, acolhedora e bem articulada de contador de histórias brasileiro (pt-BR)',
  },
};

function getCharacterVoice(characterId?: TorajoCharacterId): CharacterVoiceProfile {
  if (characterId && CHARACTER_VOICE_PROFILES[characterId]) {
    return CHARACTER_VOICE_PROFILES[characterId];
  }
  return CHARACTER_VOICE_PROFILES.torajo;
}

function getContextStyleDirection(context?: SpeechContextType): string {
  switch (context) {
    case 'explanation':
      return 'Você está explicando um conceito de leitura para uma criança de 7 anos. Fale com clareza didática, ritmo pausado, sorriso na voz e entonação viva e natural (nunca robótica ou monótona).';
    case 'instruction':
      return 'Você está dando uma instrução amigável de como jogar ou fazer a atividade. Seja clara, acolhedora, pausada e motivadora.';
    case 'feedback':
      return 'Você está reagindo ao resultado da criança com emoção genuína, entusiasmo caloroso se ela acertou ou incentivo carinhoso se precisar tentar de novo.';
    case 'hint':
      return 'Você está dando uma pista secreta e carinhosa para ajudar a criança a descobrir a resposta sem pressa.';
    case 'question':
      return 'Faça esta pergunta com entonação curiosa, convidativa e natural de desenho infantil brasileiro.';
    case 'greeting':
    default:
      return 'Fale esta frase para uma criança de 7 anos com tom alegre, expressivo, infantil, natural e pausado.';
  }
}

function buildSpeechContent(req: TtsSynthesisRequest): {
  spokenText: string;
  stylePrompt: string;
  cacheKey: string;
} {
  const cleanText = req.text.trim();
  const voiceProfile = getCharacterVoice(req.characterId);
  const baseBrazilianRule =
    'IDIOMA OBRIGATÓRIO: fale EXCLUSIVAMENTE em português do Brasil (pt-BR), com sotaque 100% nativo brasileiro. ' +
    'NUNCA use sotaque estrangeiro nem pronúncia em inglês. ';

  if (req.mode === 'syllable') {
    const phon = resolveSyllablePhonetics(cleanText, req.wordContext, req.syllableIndex);
    const spokenText = phon.spokenText;
    const cleanWordLower = req.wordContext?.trim().toLowerCase();
    const contextDetail = cleanWordLower
      ? `Esta sílaba pertence à palavra "${cleanWordLower}". Pronuncie APENAS o som curto dessa sílaba exatamente como ela soa DENTRO da palavra "${cleanWordLower}", com transcrição fonética IPA /${phon.ipa}/ (${phon.phenomenon}). `
      : `Pronuncie APENAS o som curto desta única sílaba em português do Brasil, com transcrição fonética IPA /${phon.ipa}/ (${phon.phenomenon}). `;

    const nasalRule =
      spokenText.includes('ão') || cleanWordLower?.includes('ão')
        ? 'Som nasal /ɐ̃w̃/ natural pelo nariz, nunca aberto ("ao") nem "an". '
        : '';

    const weakRRule = phon.isWeakR
      ? `ATENÇÃO AO R FRACO: em "${cleanWordLower}", este R é brando entre vogais (/ɾ/, tepe simples como em "arara"), NUNCA R forte de "rato" ou "carro". `
      : '';

    const strictAudioOnlyRule =
      'REGRAS ESTRITAS: ' +
      '1) Fale SOMENTE o som único da sílaba, sem falar a palavra inteira e sem dar explicações. ' +
      '2) PROIBIDO soletrar letra por letra (nunca diga "cê-a", "erre-a", "ene-agá"). ' +
      '3) PROIBIDO dizer nomes de letras, sinais ou diacríticos — NUNCA diga "acento", "agudo", "circunflexo", "til", "cedilha" ou "sinal". ';

    return {
      spokenText,
      stylePrompt:
        baseBrazilianRule +
        `${voiceProfile.personaStyle}. ` +
        contextDetail +
        nasalRule +
        weakRRule +
        strictAudioOnlyRule +
        'Tom alegre, pausado e claro para criança de 7 anos.',
      cacheKey: `v4:${req.characterId ?? 'torajo'}:syllable:${req.wordContext ?? ''}:${req.syllableIndex ?? ''}:${spokenText}`,
    };
  }

  if (req.mode === 'word') {
    const cleanWord = cleanText.toLowerCase();
    const nasalWordRule = cleanWord.includes('ão')
      ? 'Mantenha o som nasal natural de "ão" (/ɐ̃w̃/), bem brasileiro, nunca "ao" ou "an". '
      : '';
    return {
      spokenText: cleanWord,
      stylePrompt:
        baseBrazilianRule +
        `${voiceProfile.personaStyle}. ` +
        `Leia apenas a palavra "${cleanWord}" com dicção natural, alegre, pausada e acolhedora para uma criança em alfabetização, sem soletrar nem explicar sinais. ` +
        nasalWordRule,
      cacheKey: `v4:${req.characterId ?? 'torajo'}:word:::${cleanWord}`,
    };
  }

  const contextDir = getContextStyleDirection(req.context);
  return {
    spokenText: cleanText,
    stylePrompt:
      baseBrazilianRule +
      `${voiceProfile.personaStyle}. ` +
      contextDir +
      ' Mantenha o ritmo natural, humano e sem soar robótico.',
    cacheKey: `v4:${req.characterId ?? 'torajo'}:prompt:${req.context ?? 'greeting'}::${cleanText}`,
  };
}

async function readDiskCache(cacheHash: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(path.join(DISK_CACHE_DIR, `${cacheHash}.wav`));
  } catch {
    return null;
  }
}

async function writeDiskCache(cacheHash: string, wav: Buffer): Promise<void> {
  try {
    await fs.mkdir(DISK_CACHE_DIR, { recursive: true });
    await fs.writeFile(path.join(DISK_CACHE_DIR, `${cacheHash}.wav`), wav);
  } catch {
    // Non-fatal if disk cache cannot be written
  }
}

async function callGeminiTtsModel(
  model: 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts',
  spokenText: string,
  stylePrompt: string,
  voiceName: CharacterVoiceProfile['voiceName'],
): Promise<Buffer> {
  const response = await ttsAi.models.generateContent({
    model,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: spokenText,
            speechMetadata: {
              style: stylePrompt,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64Audio) {
    throw new Error(`Empty audio response from ${model}`);
  }
  return Buffer.from(base64Audio, 'base64');
}

export async function synthesizePtBrWav(input: TtsSynthesisRequest): Promise<Buffer> {
  if (!process.env['GEMINI_API_KEY']) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const { spokenText, stylePrompt, cacheKey } = buildSpeechContent(input);
  const cacheHash = crypto.createHash('sha1').update(cacheKey).digest('hex');

  const memCached = wavCache.get(cacheHash);
  if (memCached) {
    return memCached;
  }

  const diskCached = await readDiskCache(cacheHash);
  if (diskCached) {
    wavCache.set(cacheHash, diskCached);
    return diskCached;
  }

  const voiceProfile = getCharacterVoice(input.characterId);
  let wavBuffer: Buffer;
  try {
    wavBuffer = await callGeminiTtsModel(
      'gemini-3.8-flash-tts',
      spokenText,
      stylePrompt,
      voiceProfile.voiceName,
    );
  } catch {
    try {
      wavBuffer = await callGeminiTtsModel(
        'gemini-3.8-flash-tts',
        spokenText,
        stylePrompt,
        voiceProfile.voiceName,
      );
    } catch {
      wavBuffer = await callGeminiTtsModel(
        'gemini-3.8-flash-lite-tts',
        spokenText,
        stylePrompt,
        voiceProfile.voiceName,
      );
    }
  }

  if (wavCache.size >= MAX_CACHE_ITEMS) {
    const oldestKey = wavCache.keys().next().value;
    if (oldestKey) wavCache.delete(oldestKey);
  }
  wavCache.set(cacheHash, wavBuffer);
  await writeDiskCache(cacheHash, wavBuffer);

  return wavBuffer;
}
