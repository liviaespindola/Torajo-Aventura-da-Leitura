import type { TorajoCharacterId, WorldId } from '../types/pedagogy.ts';

/**
 * Registro central das vozes personalizadas (pt-BR) de TODOS os personagens
 * que falam no aplicativo: o elenco do Mundo Torajo e os guias dos outros
 * mundos. Cliente (`audioEngine`) e servidor (`/api/tts`) importam daqui,
 * então um personagem nunca ganha uma voz numa tela e outra voz em outra.
 *
 * As vozes já existentes do elenco foram preservadas exatamente como estavam.
 * Os guias dos outros mundos (Princesa Clara, Pipoca e Patinho) antes caíam
 * silenciosamente na voz de outro personagem; agora têm perfil próprio,
 * usando o mesmo mecanismo de voz personalizada já existente.
 */
export type WorldGuideVoiceId = 'princesa-clara' | 'pipoca-capivara' | 'patinho';

export type CharacterVoiceId = TorajoCharacterId | WorldGuideVoiceId;

export type SpeechContextType =
  | 'explanation'
  | 'instruction'
  | 'feedback'
  | 'hint'
  | 'question'
  | 'word'
  | 'syllable'
  | 'greeting';

export const SPEECH_CONTEXTS: readonly SpeechContextType[] = [
  'explanation',
  'instruction',
  'feedback',
  'hint',
  'question',
  'word',
  'syllable',
  'greeting',
];

export function isSpeechContext(value: unknown): value is SpeechContextType {
  return typeof value === 'string' && (SPEECH_CONTEXTS as readonly string[]).includes(value);
}

export interface CharacterVoiceProfile {
  displayName: string;
  voiceName: 'Puck' | 'Kore' | 'Zephyr' | 'Fenrir' | 'Charon';
  personaStyle: string;
}

export const CHARACTER_VOICE_PROFILES: Record<CharacterVoiceId, CharacterVoiceProfile> = {
  torajo: {
    displayName: 'Torajo',
    voiceName: 'Puck',
    personaStyle:
      'Voz jovem masculina, divertida, expressiva, levemente travessa e acolhedora (sotaque 100% nativo do Brasil, pt-BR), guiando uma criança com entusiasmo natural',
  },
  zulmi: {
    displayName: 'Zulmi',
    voiceName: 'Zephyr',
    personaStyle:
      'Voz feminina doce, expressiva, criativa e sorridente (pt-BR), paciente, calorosa e carinhosa',
  },
  pessy: {
    displayName: 'Pessy',
    voiceName: 'Kore',
    personaStyle:
      'Voz feminina curiosa, alegre, clara e divertida (pt-BR), com energia leve de descoberta e investigação',
  },
  morajo: {
    displayName: 'Morajo',
    voiceName: 'Fenrir',
    personaStyle:
      'Voz curiosa, esperta e amigável com personalidade de detetive atento (pt-BR), dicção clara, firme e encorajadora',
  },
  linn: {
    displayName: 'Linn',
    voiceName: 'Zephyr',
    personaStyle:
      'Voz feminina suave, acolhedora, delicada e pausada (pt-BR), transmitindo calma e carinho para a criança, sem pressa',
  },
  azedo: {
    displayName: 'Azedo',
    voiceName: 'Charon',
    personaStyle:
      'Voz masculina firme, carismática, vibrante e bem-humorada (pt-BR), animando a criança com confiança e alegria',
  },
  margo: {
    displayName: 'Margo',
    voiceName: 'Kore',
    personaStyle:
      'Voz feminina animada, expressiva, brincalhona e calorosa (pt-BR), celebrando cada conquista com entusiasmo infantil',
  },
  jay: {
    displayName: 'Jay',
    voiceName: 'Charon',
    personaStyle:
      'Voz masculina confiante, amigável, clara e descontraída (pt-BR)',
  },
  abel: {
    displayName: 'Abel',
    voiceName: 'Charon',
    personaStyle:
      'Voz calma, acolhedora e bem articulada de contador de histórias brasileiro (pt-BR)',
  },
  'princesa-clara': {
    displayName: 'Princesa Clara',
    voiceName: 'Kore',
    personaStyle:
      'Voz feminina doce, gentil e acolhedora de princesa de conto infantil brasileiro (pt-BR), calma, carinhosa e encorajadora com a criança',
  },
  'pipoca-capivara': {
    displayName: 'Pipoca, a Capivara',
    voiceName: 'Zephyr',
    personaStyle:
      'Voz feminina fofinha, tranquila e bem-humorada (pt-BR), pausada e acolhedora, como uma amiga calma da beira do lago',
  },
  patinho: {
    displayName: 'Patinho',
    voiceName: 'Puck',
    personaStyle:
      'Voz jovem, alegre e expressiva de patinho leitor (pt-BR), animada e carinhosa, incentivando a criança a ler junto',
  },
};

export const CHARACTER_VOICE_IDS = Object.keys(
  CHARACTER_VOICE_PROFILES,
) as CharacterVoiceId[];

export function isCharacterVoiceId(value: unknown): value is CharacterVoiceId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(CHARACTER_VOICE_PROFILES, value)
  );
}

/**
 * Guia que narra cada mundo quando nenhum personagem do elenco é o
 * responsável explícito pela fala. Nunca cai numa voz genérica.
 */
export const WORLD_GUIDE_VOICE_ID: Record<WorldId, CharacterVoiceId> = {
  'universo-torajo': 'torajo',
  'mundo-princesas': 'princesa-clara',
  'mundo-capivaras': 'pipoca-capivara',
  'mundo-bichinhos': 'patinho',
};

export function resolveWorldGuideVoiceId(worldId: WorldId): CharacterVoiceId {
  return WORLD_GUIDE_VOICE_ID[worldId];
}
