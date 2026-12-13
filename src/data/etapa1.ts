import {
  buildPhraseAudioKey,
  buildSyllableAudioKey,
  buildSyllableRefAudioKey,
  buildWordAudioKey,
} from '../engine/customAudioStore.ts';

/** Etapa 1: vogais + sílabas com M, L e V. Áudios são gravações da família. */

export const ETAPA1_VOWELS = ['A', 'E', 'I', 'O', 'U'];
export const ETAPA1_DIPHTHONGS = ['AI', 'OI', 'EU', 'AU', 'UI'];

export const ETAPA1_FAMILIES: Array<{
  letter: string;
  syllables: string[];
  colorClass: string;
  softClass: string;
}> = [
  { letter: 'M', syllables: ['MA', 'ME', 'MI', 'MO', 'MU'], colorClass: 'border-rose-400 bg-rose-500 text-white', softClass: 'border-rose-300 bg-rose-50 text-rose-950' },
  { letter: 'L', syllables: ['LA', 'LE', 'LI', 'LO', 'LU'], colorClass: 'border-sky-400 bg-sky-500 text-white', softClass: 'border-sky-300 bg-sky-50 text-sky-950' },
  { letter: 'V', syllables: ['VA', 'VE', 'VI', 'VO', 'VU'], colorClass: 'border-violet-400 bg-violet-500 text-white', softClass: 'border-violet-300 bg-violet-50 text-violet-950' },
];

export interface Etapa1Word {
  id: string;
  word: string;
  syllables: string[];
  drawing: string;
}

export const ETAPA1_WORDS: Etapa1Word[] = [
  { id: 'mala', word: 'MALA', syllables: ['MA', 'LA'], drawing: '🧳' },
  { id: 'mola', word: 'MOLA', syllables: ['MO', 'LA'], drawing: '🌀' },
  { id: 'lama', word: 'LAMA', syllables: ['LA', 'MA'], drawing: '🟤' },
  { id: 'mula', word: 'MULA', syllables: ['MU', 'LA'], drawing: '🐴' },
  { id: 'lua', word: 'LUA', syllables: ['LU', 'A'], drawing: '🌙' },
  { id: 'luva', word: 'LUVA', syllables: ['LU', 'VA'], drawing: '🧤' },
  { id: 'lima', word: 'LIMA', syllables: ['LI', 'MA'], drawing: '🍋' },
  { id: 'uva', word: 'UVA', syllables: ['U', 'VA'], drawing: '🍇' },
  { id: 'ovo', word: 'OVO', syllables: ['O', 'VO'], drawing: '🥚' },
  { id: 'vila', word: 'VILA', syllables: ['VI', 'LA'], drawing: '🏘️' },
  { id: 'vela', word: 'VELA', syllables: ['VE', 'LA'], drawing: '🕯️' },
  { id: 'vovo', word: 'VOVÓ', syllables: ['VO', 'VÓ'], drawing: '👵' },
];

export const ETAPA1_PHRASES: Array<{ id: string; text: string }> = [
  { id: 'frase-eu-amo-a-vovo', text: 'EU AMO A VOVÓ' },
  { id: 'frase-vovo-viu-a-uva', text: 'VOVÓ VIU A UVA' },
  { id: 'frase-eu-vi-a-lua', text: 'EU VI A LUA' },
  { id: 'frase-a-mula-viu-a-vila', text: 'A MULA VIU A VILA' },
];

export const ETAPA1_INSTRUCTIONS: Array<{ id: string; text: string }> = [
  { id: 'instrucao-jogar', text: 'Oi! Toque em Jogar para a gente brincar de ler.' },
  { id: 'instrucao-ouvir', text: 'Olhe a letra bem grande e ouça o som dela. Toque para ouvir de novo.' },
  { id: 'instrucao-juntar', text: 'Junte as duas peças: arraste uma até encostar na outra, ou toque nas peças na ordem.' },
  { id: 'instrucao-encontrar', text: 'Ouça o som e toque na peça certa.' },
  { id: 'instrucao-montar', text: 'Monte a palavra juntando as sílabas na ordem certa.' },
  { id: 'instrucao-frase', text: 'Agora ouça a frase inteirinha.' },
  { id: 'feedback-acerto', text: 'Muito bem! Você tentou e conseguiu!' },
  { id: 'feedback-tentar', text: 'Quase! Ouça de novo e tente outra vez. Você consegue!' },
  { id: 'feedback-mostrar', text: 'Olha como se faz. Agora é a sua vez, do mesmo jeitinho.' },
  { id: 'feedback-fim', text: 'Parabéns! Você brincou de ler e foi muito bem!' },
  { id: 'ajuda-adulto', text: 'Peça ajuda para um adulto, por favor.' },
];

export interface RecordingItem {
  key: string;
  group: string;
  label: string;
  hint: string;
  optional?: boolean;
}

/** Lista completa do que a família precisa gravar na tela "Gravar sons". */
export function buildEtapa1RecordingList(): RecordingItem[] {
  const items: RecordingItem[] = [];
  for (const v of [...ETAPA1_VOWELS, ...ETAPA1_DIPHTHONGS]) {
    items.push({ key: buildSyllableRefAudioKey(v), group: 'Vogais e encontros', label: v, hint: `Fale só o som: ${v}` });
  }
  for (const fam of ETAPA1_FAMILIES) {
    items.push({ key: buildSyllableRefAudioKey(fam.letter), group: 'Letras M, L e V', label: fam.letter, hint: `Som da letra ${fam.letter} sozinha, bem curtinho` });
    for (const syl of fam.syllables) {
      items.push({ key: buildSyllableRefAudioKey(syl), group: `Sílabas com ${fam.letter}`, label: syl, hint: `Fale só a sílaba: ${syl}` });
    }
  }
  for (const w of ETAPA1_WORDS) {
    items.push({ key: buildWordAudioKey(w.id), group: 'Palavras', label: w.word, hint: `Fale a palavra inteira: ${w.word}` });
    w.syllables.forEach((syl, idx) => {
      if (/[EOÓ]/.test(syl)) {
        items.push({
          key: buildSyllableAudioKey(w.id, idx),
          group: 'Sílabas dentro da palavra (E e O)',
          label: `${syl} em ${w.word}`,
          hint: `Fale a sílaba ${syl} do jeitinho que ela soa em ${w.word}`,
        });
      }
    });
  }
  for (const f of ETAPA1_PHRASES) {
    items.push({ key: buildPhraseAudioKey(f.id), group: 'Frases', label: f.text, hint: 'Leia a frase devagar, com carinho' });
  }
  for (const i of ETAPA1_INSTRUCTIONS) {
    items.push({ key: buildPhraseAudioKey(i.id), group: 'Instruções faladas', label: i.text, hint: 'Leia a instrução como falaria para a criança' });
  }
  return items;
}
