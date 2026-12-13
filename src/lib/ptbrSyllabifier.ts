/**
 * Segmentador Silábico Oficial para Português do Brasil (pt-BR).
 *
 * Regras implementadas:
 * 1. Preserva estritamente a grafia original (NUNCA acrescenta letras, consoantes ou acentos inexistentes —
 *    ex.: COROA -> ['CO', 'RO', 'A'], nunca 'CO - RRO - A').
 * 2. Dígrafos inseparáveis (CH, LH, NH, QU, GU) permanecem juntos na mesma sílaba.
 * 3. Letras duplicadas e dígrafos separáveis (RR, SS, SC, SÇ, XC, XS, CC, CÇ, MM, NN) são separados.
 * 4. Encontros consonantais inseparáveis em ataque complexo (BL, BR, CL, CR, DR, FL, FR, GL, GR, PL, PR, TL, TR, VR)
 *    acompanham a vogal seguinte; encontros separáveis deixam a primeira consoante na coda anterior.
 * 5. Hiatos (duas vogais fortes como OA em COROA/TOALHA/JOANINHA, OE em COELHO, E-ÃO em LEÃO, I-ÃO em AVIÃO,
 *    vogais altas acentuadas Í/Ú como SAÚDE/PAÍS, I/U antes de NH como RAINHA) separam em sílabas distintas.
 * 6. Ditongos orais e nasais (ÃO, ÃE, ÕE, AI, EI, OI, UI, AU, EU, OU) e tritongos permanecem juntos.
 */

export interface SyllabificationResult {
  word: string;
  syllables: string[];
  syllableCount: number;
  hasHiatus: boolean;
  hasDigraph: boolean;
  hasConsonantCluster: boolean;
  hasDoubledLetters: boolean;
}

const STRONG_VOWELS = new Set(['a', 'á', 'â', 'ã', 'à', 'e', 'é', 'ê', 'o', 'ó', 'ô', 'õ']);
const HIGH_VOWELS = new Set(['i', 'í', 'u', 'ú', 'ü']);
const ALL_VOWELS = new Set([...STRONG_VOWELS, ...HIGH_VOWELS]);
const STRESSED_HIGH_VOWELS = new Set(['í', 'ú']);

const INSEPARABLE_CLUSTERS = new Set([
  'ch',
  'lh',
  'nh',
  'qu',
  'gu',
  'bl',
  'br',
  'cl',
  'cr',
  'dr',
  'fl',
  'fr',
  'gl',
  'gr',
  'pl',
  'pr',
  'tl',
  'tr',
  'vr',
]);

const SEPARABLE_CONSONANT_DIGRAPHS = new Set([
  'rr',
  'ss',
  'sc',
  'sç',
  'xc',
  'xs',
  'cc',
  'cç',
]);

/**
 * Exceções lexicais e palavras de referência pedagógica onde há fronteira morfológica
 * ou convenção escolar consolidada em alfabetização brasileira.
 */
const LEXICON_SYLLABLE_OVERRIDES: Record<string, string[]> = {
  COROA: ['CO', 'RO', 'A'],
  PRAIA: ['PRA', 'IA'],
  SAIA: ['SA', 'IA'],
  MEIA: ['ME', 'IA'],
  BOIA: ['BO', 'IA'],
  JOIA: ['JO', 'IA'],
  SUBLINHAR: ['SUB', 'LI', 'NHAR'],
  ABRUPTO: ['AB', 'RUP', 'TO'],
  SUBLOCAR: ['SUB', 'LO', 'CAR'],
  SUBLINGUAL: ['SUB', 'LIN', 'GUAL'],
};

function isVowel(ch: string): boolean {
  return ALL_VOWELS.has(ch.toLowerCase());
}

function isStrongVowel(ch: string): boolean {
  return STRONG_VOWELS.has(ch.toLowerCase());
}

function isStressedHighVowel(ch: string): boolean {
  return STRESSED_HIGH_VOWELS.has(ch.toLowerCase());
}

function normalizeBaseVowel(ch: string): string {
  return ch
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Decide se duas vogais consecutivas v1 e v2 formam HIATO (true = separa)
 * ou DITONGO (false = ficam na mesma sílaba).
 */
function shouldSplitVowelPair(chars: string[], i1: number, i2: number): boolean {
  const v1 = chars[i1];
  const v2 = chars[i2];
  const b1 = normalizeBaseVowel(v1);
  const b2 = normalizeBaseVowel(v2);
  const nextChar = chars[i2 + 1] ?? '';
  const nextTwo = chars.slice(i2 + 1, i2 + 3).join('');

  // Ditongos nasais: ão, ãe, õe NUNCA se separam
  if ((v1 === 'ã' && (v2 === 'o' || v2 === 'e')) || (v1 === 'õ' && v2 === 'e')) {
    return false;
  }

  // Vogal seguida de ão (ex.: LE-ÃO, A-VI-ÃO, CA-MI-NHÃO) -> hiato antes do ditongo nasal
  if (v2 === 'ã' && nextChar === 'o') {
    return true;
  }

  // Duas vogais fortes (a, e, o) sempre formam hiato (ex.: CO-RO-A, CO-E-LHO, TO-A-LHA, JO-A-NI-NHA)
  if (isStrongVowel(v1) && isStrongVowel(v2)) {
    return true;
  }

  // Segunda vogal alta acentuada (í, ú) após outra vogal -> hiato (ex.: SA-Ú-DE, PA-ÍS, BA-Ú, VI-Ú-VA)
  if (isStressedHighVowel(v2)) {
    return true;
  }

  // Primeira vogal alta acentuada (í, ú) antes de outra vogal -> hiato (ex.: PI-A-Í? / SA-Í-A, RO-Í-A)
  if (isStressedHighVowel(v1)) {
    return true;
  }

  // Forte + alta (ai, ei, oi, ui, au, eu, ou)
  if (isStrongVowel(v1) && !isStrongVowel(v2)) {
    // Antes de NH forma hiato: RA-I-NHA, MO-I-NHO, BA-I-NHA
    if (nextTwo === 'nh') {
      return true;
    }
    // Vogal alta seguida de consoante de coda (l, m, n, r, z) no fim ou antes de outra consoante -> hiato
    // Ex.: RA-UL, CA-IR, SA-IR, JU-IZ, RU-IM, A-IN-DA
    if (
      ['l', 'm', 'n', 'r', 'z'].includes(nextChar) &&
      (i2 + 2 >= chars.length || !isVowel(chars[i2 + 2]))
    ) {
      // Exceção: -eim/-aim não comuns, mas -uim (ru-im), -uir (a-tri-bu-ir), -air (ca-ir) separam
      return true;
    }
    return false;
  }

  // Alta + Forte (ia, ie, io, ua, ue, uo)
  if (!isStrongVowel(v1) && isStrongVowel(v2)) {
    // Duas vogais altas iguais? Não é este caso.
    // Em português padrão / alfabetização, i/u átono antes de vogal forte forma hiato na maior parte das palavras
    // (ex.: DI-A, RU-A, LU-A, TI-A, PI-A, CRI-AN-ÇA, VI-O-LÃO), exceto quando faz parte de QU/GU (tratado no núcleo).
    return true;
  }

  // Duas vogais altas (iu, ui):
  // ui / iu geralmente são ditongos (CUI-DA-DO, PAR-TIU, A-ZUI), exceto se seguidos de r/l/z/n/m ou iguais (uu/ii)
  if (b1 === b2) {
    return true;
  }
  if (
    ['l', 'm', 'n', 'r', 'z'].includes(nextChar) &&
    (i2 + 2 >= chars.length || !isVowel(chars[i2 + 2]))
  ) {
    return true;
  }
  return false;
}

interface NucleusSpan {
  start: number;
  end: number; // inclusive
}

function syllabifySingleWord(rawWord: string): string[] {
  const trimmed = rawWord.trim();
  if (!trimmed) return [];

  const upper = trimmed.toUpperCase();
  if (LEXICON_SYLLABLE_OVERRIDES[upper]) {
    return [...LEXICON_SYLLABLE_OVERRIDES[upper]];
  }

  const chars = Array.from(trimmed.toLowerCase());
  const n = chars.length;

  // Marca posições onde U faz parte do dígrafo consonantal QU ou GU antes de vogal
  const isConsonantU = new Array<boolean>(n).fill(false);
  for (let i = 0; i < n - 2; i++) {
    if ((chars[i] === 'q' || chars[i] === 'g') && chars[i + 1] === 'u' && isVowel(chars[i + 2])) {
      isConsonantU[i + 1] = true;
    }
  }

  const isNucleusChar = (idx: number) => isVowel(chars[idx]) && !isConsonantU[idx];

  // Identifica os núcleos vocálicos (cada núcleo = 1 sílaba)
  const nuclei: NucleusSpan[] = [];
  let i = 0;
  while (i < n) {
    if (!isNucleusChar(i)) {
      i++;
      continue;
    }
    const start = i;
    let end = i;
    while (end + 1 < n && isNucleusChar(end + 1)) {
      if (shouldSplitVowelPair(chars, end, end + 1)) {
        break;
      }
      end++;
    }
    nuclei.push({ start, end });
    i = end + 1;
  }

  if (nuclei.length <= 1) {
    return [upper];
  }

  // Calcula os pontos de corte entre núcleos consecutivos
  const splitPoints: number[] = [0];
  for (let k = 0; k < nuclei.length - 1; k++) {
    const leftEnd = nuclei[k].end;
    const rightStart = nuclei[k + 1].start;
    const consCount = rightStart - leftEnd - 1;

    if (consCount <= 0) {
      // Hiato direto entre dois núcleos vocálicos
      splitPoints.push(rightStart);
      continue;
    }

    if (consCount === 1) {
      // Consoante simples intervocálica sempre inicia a sílaba seguinte (ex.: CO-RO-A, CA-SA)
      splitPoints.push(leftEnd + 1);
      continue;
    }

    const consSlice = chars.slice(leftEnd + 1, rightStart).join('');

    if (consCount === 2) {
      // Letras duplicadas (rr, ss, etc.) ou dígrafos separáveis (sc, sç, xc, xs) -> sempre separam
      if (consSlice[0] === consSlice[1] || SEPARABLE_CONSONANT_DIGRAPHS.has(consSlice)) {
        splitPoints.push(leftEnd + 2);
      } else if (INSEPARABLE_CLUSTERS.has(consSlice)) {
        // Ataque complexo (br, pr, tr, ch, lh, nh, qu, gu, ...) -> vai inteiro para a sílaba seguinte
        splitPoints.push(leftEnd + 1);
      } else {
        // Encontro consonantal separável (rc, rt, nc, pt, dv, ...) -> 1ª na coda, 2ª no ataque
        splitPoints.push(leftEnd + 2);
      }
      continue;
    }

    // 3 ou mais consoantes entre vogais (ex.: CONS-TRU-IR, PRIN-CE-SA, PERS-PICAZ, TRANS-POR-TE)
    const lastTwo = consSlice.slice(-2);
    if (INSEPARABLE_CLUSTERS.has(lastTwo) && consSlice[consCount - 3] !== consSlice[consCount - 2]) {
      splitPoints.push(rightStart - 2);
    } else {
      splitPoints.push(rightStart - 1);
    }
  }
  splitPoints.push(n);

  const syllables: string[] = [];
  const origChars = Array.from(upper);
  for (let s = 0; s < splitPoints.length - 1; s++) {
    const piece = origChars.slice(splitPoints[s], splitPoints[s + 1]).join('');
    if (piece) {
      syllables.push(piece);
    }
  }
  return syllables;
}

/**
 * Separa uma palavra (ou expressão com hífen) nas suas sílabas oficiais em Português do Brasil.
 */
export function syllabifyPtBr(rawInput: string): SyllabificationResult {
  const cleaned = rawInput.trim().replace(/[^a-zA-ZÀ-ÿçÇ-]/g, '');
  const upperWord = cleaned.toUpperCase();

  if (!upperWord) {
    return {
      word: '',
      syllables: [],
      syllableCount: 0,
      hasHiatus: false,
      hasDigraph: false,
      hasConsonantCluster: false,
      hasDoubledLetters: false,
    };
  }

  const parts = upperWord.split('-').filter(Boolean);
  const syllables = parts.flatMap((part) => syllabifySingleWord(part));

  const lower = upperWord.toLowerCase();
  const hasDoubledLetters = /([a-z])\1/.test(lower);
  const hasDigraph = /(ch|lh|nh|rr|ss|qu|gu|sc|sç|xc|xs)/.test(lower);
  const hasConsonantCluster = /(bl|br|cl|cr|dr|fl|fr|gl|gr|pl|pr|tl|tr|vr)/.test(lower);

  let hasHiatus = false;
  for (let i = 0; i < syllables.length - 1; i++) {
    const endChar = syllables[i].slice(-1);
    const startChar = syllables[i + 1][0];
    if (endChar && startChar && isVowel(endChar) && isVowel(startChar)) {
      hasHiatus = true;
      break;
    }
  }

  return {
    word: upperWord,
    syllables,
    syllableCount: syllables.length,
    hasHiatus,
    hasDigraph,
    hasConsonantCluster,
    hasDoubledLetters,
  };
}
