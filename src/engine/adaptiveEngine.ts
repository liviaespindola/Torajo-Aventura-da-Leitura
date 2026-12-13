import { MISSIONS_CATALOG } from '../data/assets.ts';
import { PATTERN_MODULES, WORDS_CATALOG } from '../data/curriculum.ts';
import type {
  AppState,
  ErrorProfile,
  HintLevel,
  MissionDefinition,
  PatternMastery,
  SyllablePatternId,
  WordItem,
  WorldId,
} from '../types/pedagogy.ts';

export const MVP_PATTERNS: SyllablePatternId[] = ['VOGAIS', 'MLV', 'NH', 'LH', 'CH', 'BR', 'PR', 'TR', 'ÃO'];

export function createInitialMastery(): Record<string, PatternMastery> {
  const map: Record<string, PatternMastery> = {};
  for (const mod of PATTERN_MODULES) {
    if (!mod.availableInMvp) continue;
    map[mod.id] = {
      patternId: mod.id,
      attempts: 0,
      correctAttempts: 0,
      independentCorrect: 0,
      consecutiveErrors: 0,
      hintsUsed: 0,
      errorCounts: { A: 0, B: 0, C: 0, D: 0, E: 0 },
      mastered: false,
      independentDays: [],
      nextReviewAt: new Date().toISOString(),
    };
  }
  return map;
}

export function getNextPatternToUnlock(
  currentUnlocked: SyllablePatternId[],
  completedPatternId: SyllablePatternId,
): SyllablePatternId | null {
  const completedIdx = MVP_PATTERNS.indexOf(completedPatternId);
  if (completedIdx >= 0 && completedIdx + 1 < MVP_PATTERNS.length) {
    const candidate = MVP_PATTERNS[completedIdx + 1];
    if (!currentUnlocked.includes(candidate)) {
      return candidate;
    }
  }
  const firstLocked = MVP_PATTERNS.find((p) => !currentUnlocked.includes(p));
  return firstLocked ?? null;
}

export function getPatternsUpTo(targetPattern: SyllablePatternId): SyllablePatternId[] {
  const idx = MVP_PATTERNS.indexOf(targetPattern);
  if (idx <= 0) return [MVP_PATTERNS[0]];
  return MVP_PATTERNS.slice(0, idx + 1);
}

export interface MissionProgressStatus {
  mission: MissionDefinition;
  current: number;
  completed: boolean;
  claimed: boolean;
}

export function computeMissionProgress(state: AppState): MissionProgressStatus[] {
  const collectedCount = Object.keys(state.collectedWords).length;
  const independentCount = Object.values(state.collectedWords).filter((w) => w.readWithoutImage).length;
  const masteredCount = MVP_PATTERNS.filter((pid) => state.mastery[pid]?.mastered).length;

  return MISSIONS_CATALOG.map((mission) => {
    let current = 0;
    switch (mission.id) {
      case 'mission-first-ep':
        current = Math.min(mission.target, state.sessions.length);
        break;
      case 'mission-word-hunter':
        current = Math.min(mission.target, collectedCount);
        break;
      case 'mission-detective-pessy':
        current = Math.min(mission.target, independentCount);
        break;
      case 'mission-studio-marathon':
        current = Math.min(mission.target, masteredCount);
        break;
      default:
        current = 0;
    }

    return {
      mission,
      current,
      completed: current >= mission.target,
      claimed: state.claimedMissions.includes(mission.id),
    };
  });
}

/**
 * Progressão adaptativa de pistas:
 * 0 = Sem ajuda
 * 1 = Destaque visual
 * 2 = Apoio sonoro
 * 3 = Demonstração guiada
 */
export function calculateHintLevel(attemptInCurrentStep: number, consecutiveErrors: number): HintLevel {
  if (consecutiveErrors >= 2 && attemptInCurrentStep >= 1) {
    return Math.min(3, attemptInCurrentStep + 1) as HintLevel;
  }
  if (attemptInCurrentStep <= 0) return 0;
  if (attemptInCurrentStep === 1) return 1;
  if (attemptInCurrentStep === 2) return 2;
  return 3;
}

export function isPatternMastered(m: PatternMastery): boolean {
  if (m.attempts < 4) return false;
  const accuracy = m.correctAttempts / m.attempts;
  const distinctDays = new Set(m.independentDays ?? []).size;
  // Domínio de verdade: acertos sem ajuda em sessões de dias diferentes.
  return accuracy >= 0.8 && m.independentCorrect >= 3 && distinctDays >= 2;
}

export function recordPatternAttempt(
  current: PatternMastery,
  params: {
    success: boolean;
    hintLevelUsed: HintLevel;
    errorType?: ErrorProfile;
    now?: Date;
  },
): PatternMastery {
  const now = params.now ?? new Date();
  const next: PatternMastery = {
    ...current,
    errorCounts: { ...current.errorCounts },
    attempts: current.attempts + 1,
    lastPracticedAt: now.toISOString(),
  };

  if (params.success) {
    next.correctAttempts += 1;
    next.consecutiveErrors = 0;
    if (params.hintLevelUsed === 0) {
      next.independentCorrect += 1;
      const day = now.toISOString().slice(0, 10);
      next.independentDays = Array.from(new Set([...(current.independentDays ?? []), day]));
    } else {
      next.hintsUsed += 1;
    }
  } else {
    next.consecutiveErrors += 1;
    if (params.hintLevelUsed > 0) {
      next.hintsUsed += 1;
    }
    if (params.errorType) {
      next.errorCounts[params.errorType] += 1;
    }
  }

  next.mastered = current.mastered || isPatternMastered(next);

  const hoursUntilNext = next.mastered ? 72 : params.success ? 24 : 6;
  next.nextReviewAt = new Date(now.getTime() + hoursUntilNext * 3600 * 1000).toISOString();

  return next;
}

export interface SessionPlan {
  patternId: SyllablePatternId;
  reviewWord: WordItem;
  guidedWords: WordItem[];
  novelTransferWord: WordItem;
  shouldUseAlternativeExplanation: boolean;
  interventionNote?: string;
}

export function selectNextSessionPlan(
  state: AppState,
  chosenWorld: WorldId,
  forcedPatternId?: SyllablePatternId,
): SessionPlan {
  const now = Date.now();
  const unlockedPool =
    state.unlockedPatterns && state.unlockedPatterns.length > 0 ? state.unlockedPatterns : ['VOGAIS'];
  let targetPattern: SyllablePatternId = forcedPatternId ?? state.activePatternId;

  if (!forcedPatternId) {
    const duePattern = MVP_PATTERNS.find((pid) => {
      if (!unlockedPool.includes(pid)) return false;
      const m = state.mastery[pid];
      return m && !m.mastered && new Date(m.nextReviewAt).getTime() <= now;
    });
    const unmastered = MVP_PATTERNS.find(
      (pid) => unlockedPool.includes(pid) && !state.mastery[pid]?.mastered,
    );
    targetPattern = duePattern ?? unmastered ?? state.activePatternId ?? 'VOGAIS';
  }

  const patternWords = WORDS_CATALOG.filter((w) => w.targetPattern === targetPattern);
  const sortByWorldAndDifficulty = (list: WordItem[]) =>
    [...list].sort((a, b) => {
      const aMatch = a.worldAffinity.includes(chosenWorld) ? 0 : 1;
      const bMatch = b.worldAffinity.includes(chosenWorld) ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return a.difficulty - b.difficulty;
    });

  const sorted = sortByWorldAndDifficulty(patternWords);
  const novelCandidates = sorted.filter((w) => w.isNovelTransferWord);
  const regularMulti = sorted.filter((w) => !w.isNovelTransferWord && w.syllables.length >= 2);
  const regularCandidates = sorted.filter((w) => !w.isNovelTransferWord);

  const novelTransferWord = novelCandidates[0] ?? sorted[sorted.length - 1];
  const guidedWords = (
    regularMulti.length >= 2
      ? regularMulti
      : regularCandidates.length >= 2
      ? regularCandidates
      : sorted
  ).slice(0, 2);

  const simpleWords = sortByWorldAndDifficulty(
    WORDS_CATALOG.filter((w) => w.targetPattern === 'SIMPLES' || state.collectedWords[w.id]),
  );
  const reviewWord = simpleWords[0] ?? WORDS_CATALOG[0];

  const mastery = state.mastery[targetPattern];
  const shouldUseAlternativeExplanation = (mastery?.consecutiveErrors ?? 0) >= 2;
  const interventionNote = shouldUseAlternativeExplanation
    ? 'Vamos diminuir o passo e experimentar outra explicação bem tranquila.'
    : undefined;

  return {
    patternId: targetPattern,
    reviewWord,
    guidedWords,
    novelTransferWord,
    shouldUseAlternativeExplanation,
    interventionNote,
  };
}

export function getDominantDifficultyDescription(m: PatternMastery): string {
  const entries = Object.entries(m.errorCounts) as [ErrorProfile, number][];
  entries.sort((a, b) => b[1] - a[1]);
  const [topType, count] = entries[0];
  if (count === 0) return 'Sem dificuldades marcantes registradas até o momento.';

  const descriptions: Record<ErrorProfile, string> = {
    A: 'Precisa de mais contato visual para reconhecer a dupla de letras antes de tentar ler.',
    B: 'Reconhece as letras, mas ainda confunde o som (ex.: LHA vs. LA ou BRA vs. BAR).',
    C: 'Identifica os sons isolados, mas precisa de apoio para juntar as sílabas na ordem certa.',
    D: 'Monta as sílabas corretamente e está treinando a leitura contínua da palavra inteira.',
    E: 'Lê bem palavras conhecidas e está ganhando autonomia para decodificar palavras inéditas sem apoio de imagem.',
  };
  return descriptions[topType];
}

export function getHomeActivitySuggestions(state: AppState): string[] {
  const suggestions: string[] = [];
  const struggling = MVP_PATTERNS.filter((pid) => {
    const m = state.mastery[pid];
    return m && m.attempts > 0 && !m.mastered;
  });

  if (struggling.includes('NH') || struggling.includes('LH') || struggling.includes('CH')) {
    suggestions.push(
      'Brinquem na cozinha ou no passeio de "Caça ao H": procurem palavras com NH, LH ou CH em rótulos e placas (ex.: bolacha, toalha, milho).',
    );
  }
  if (struggling.includes('BR') || struggling.includes('PR') || struggling.includes('TR')) {
    suggestions.push(
      'Façam comparações em voz alta bem devagar: "BOLA tem LA, BOLHA tem LHA; BARCO tem BAR, BRAÇO tem BRA".',
    );
  }
  if (struggling.includes('ÃO')) {
    suggestions.push(
      'Brinquem com o som nasal do "ÃO": digam juntas PÃO, MÃO, BALÃO e LIMÃO sentindo o som vibrar suavemente no nariz.',
    );
  }
  suggestions.push(
    'Leiam juntas por 5 minutos em um momento calmo, deixando a criança apontar com o dedo cada sílaba enquanto pronuncia.',
  );
  suggestions.push(
    'Valorizem o esforço de tentar decodificar uma palavra desconhecida, mesmo quando ela precisar ouvir o som novamente.',
  );
  return suggestions;
}
