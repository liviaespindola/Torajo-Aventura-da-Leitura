import {
  buildPhraseAudioKey,
  buildSyllableRefAudioKey,
  buildWordAudioKey,
} from '../engine/customAudioStore.ts';
import type { RecordingItem } from './etapa1.ts';

/**
 * Mundo 1 (Torajo, montanhas): vogais e encontros.
 * 8 paradas progressivas — 6 lições, 1 revisão, 1 historinha.
 * Áudios são gravações da família; sem gravação, a atividade não aparece.
 */

export type MinigameId = 'bolhas' | 'ponte' | 'alimente';

export const MINIGAMES: MinigameId[] = ['bolhas', 'ponte', 'alimente'];

export interface Mundo1Figure {
  id: string;
  name: string;
  emoji: string;
  /** Vogal do som inicial. */
  initial: string;
}

export const MUNDO1_FIGURES: Mundo1Figure[] = [
  { id: 'abelha', name: 'ABELHA', emoji: '🐝', initial: 'A' },
  { id: 'aviao', name: 'AVIÃO', emoji: '✈️', initial: 'A' },
  { id: 'elefante', name: 'ELEFANTE', emoji: '🐘', initial: 'E' },
  { id: 'estrela', name: 'ESTRELA', emoji: '⭐', initial: 'E' },
  { id: 'ilha', name: 'ILHA', emoji: '🏝️', initial: 'I' },
  { id: 'ioio', name: 'IOIÔ', emoji: '🪀', initial: 'I' },
  { id: 'ovo', name: 'OVO', emoji: '🥚', initial: 'O' },
  { id: 'olho', name: 'OLHO', emoji: '👁️', initial: 'O' },
  { id: 'uva', name: 'UVA', emoji: '🍇', initial: 'U' },
  { id: 'urso', name: 'URSO', emoji: '🐻', initial: 'U' },
];

export interface Mundo1Stop {
  /** Sons novos/foco da parada (vogais e encontros). */
  sounds: string[];
  /** Sons já ensinados que podem aparecer como opção/revisão. */
  reviewSounds: string[];
  /** Encontros que a Ponte pode montar nesta parada. */
  bridgePairs: string[];
  /** Vogais cujas figuras podem aparecer (som inicial). */
  figureInitials: string[];
  kind: 'licao' | 'revisao' | 'historinha';
}

const ALL_VOWELS = ['A', 'E', 'I', 'O', 'U'];
const ALL_DIPHTHONGS = ['AI', 'OI', 'EU', 'AU', 'UI'];

/**
 * Conteúdo por parada:
 * 1: A, E, I (+ figuras A/E/I, Ponte monta AI)
 * 2: O, U (revisão A/E/I, Ponte monta OI e AU)
 * 3: AI, OI
 * 4: EU, AU
 * 5: UI (+ mistura dos encontros)
 * 6: figuras pelo som inicial (todas as vogais)
 * 7: revisão de tudo
 * 8: historinha (frases faladas) entre os minijogos
 */
export const MUNDO1_STOPS: Mundo1Stop[] = [
  { kind: 'licao', sounds: ['A', 'E', 'I'], reviewSounds: [], bridgePairs: ['AI'], figureInitials: ['A', 'E', 'I'] },
  { kind: 'licao', sounds: ['O', 'U'], reviewSounds: ['A', 'E', 'I'], bridgePairs: ['OI', 'AU'], figureInitials: ['O', 'U', 'A'] },
  { kind: 'licao', sounds: ['AI', 'OI'], reviewSounds: ALL_VOWELS, bridgePairs: ['AI', 'OI'], figureInitials: ALL_VOWELS },
  { kind: 'licao', sounds: ['EU', 'AU'], reviewSounds: [...ALL_VOWELS, 'AI', 'OI'], bridgePairs: ['EU', 'AU'], figureInitials: ALL_VOWELS },
  { kind: 'licao', sounds: ['UI'], reviewSounds: [...ALL_VOWELS, 'AI', 'OI', 'EU', 'AU'], bridgePairs: ['UI', 'AI', 'OI', 'EU', 'AU'], figureInitials: ALL_VOWELS },
  { kind: 'licao', sounds: ALL_VOWELS, reviewSounds: ALL_DIPHTHONGS, bridgePairs: ALL_DIPHTHONGS, figureInitials: ALL_VOWELS },
  { kind: 'revisao', sounds: [...ALL_VOWELS, ...ALL_DIPHTHONGS], reviewSounds: [], bridgePairs: ALL_DIPHTHONGS, figureInitials: ALL_VOWELS },
  { kind: 'historinha', sounds: [...ALL_VOWELS, ...ALL_DIPHTHONGS], reviewSounds: [], bridgePairs: ALL_DIPHTHONGS, figureInitials: ALL_VOWELS },
];

/** Historinha final: frases curtas só com vogais, encontros e figuras ensinadas. */
export const MUNDO1_STORY: Array<{ id: string; text: string; emoji: string }> = [
  { id: 'historinha-1', text: 'OI! OI, ABELHA!', emoji: '🐝' },
  { id: 'historinha-2', text: 'AI! A UVA! EU E A UVA!', emoji: '🍇' },
  { id: 'historinha-3', text: 'OI, OVO! EU VI O OVO!', emoji: '🥚' },
];

export const MUNDO1_INSTRUCTIONS: Array<{ id: string; text: string }> = [
  { id: 'instrucao-bolhas', text: 'Ouça o som e estoure a bolha certa.' },
  { id: 'instrucao-ponte', text: 'Junte as duas peças na ponte: arraste uma até encostar na outra, ou toque nas peças na ordem.' },
  { id: 'instrucao-alimente', text: 'Ouça o que o Torajo quer e dê para ele: arraste até ele ou toque na peça certa.' },
  { id: 'instrucao-historinha', text: 'Agora a historinha. Ouça com atenção.' },
];

export function figureAudioKey(figureId: string): string {
  return buildWordAudioKey(`figura-${figureId}`);
}

/** Gravações do Mundo 1 para a tela "Gravar sons" (Área dos Pais). */
export function buildMundo1RecordingList(): RecordingItem[] {
  const items: RecordingItem[] = [];
  for (const s of [...ALL_VOWELS, ...ALL_DIPHTHONGS]) {
    items.push({
      key: buildSyllableRefAudioKey(s),
      group: 'Mundo 1 · Vogais e encontros',
      label: s,
      hint: `Fale só o som: ${s}`,
    });
  }
  for (const f of MUNDO1_FIGURES) {
    items.push({
      key: figureAudioKey(f.id),
      group: 'Mundo 1 · Figuras (som inicial)',
      label: `${f.emoji} ${f.name}`,
      hint: `Fale o nome da figura, destacando o começo: ${f.name}`,
    });
  }
  for (const i of MUNDO1_INSTRUCTIONS) {
    items.push({
      key: buildPhraseAudioKey(i.id),
      group: 'Mundo 1 · Instruções dos minijogos',
      label: i.text,
      hint: 'Leia a instrução como falaria para a criança',
    });
  }
  for (const s of MUNDO1_STORY) {
    items.push({
      key: buildPhraseAudioKey(s.id),
      group: 'Mundo 1 · Historinha',
      label: s.text,
      hint: 'Leia a frase da historinha devagar, com carinho',
    });
  }
  return items;
}
