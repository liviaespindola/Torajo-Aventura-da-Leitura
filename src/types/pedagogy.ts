export type WorldId =
  | 'universo-torajo'
  | 'mundo-princesas'
  | 'mundo-capivaras'
  | 'mundo-bichinhos';

export type TorajoCharacterId =
  | 'torajo'
  | 'morajo'
  | 'zulmi'
  | 'linn'
  | 'pessy'
  | 'azedo'
  | 'jay'
  | 'margo'
  | 'abel';

export type PatternCategory =
  | 'simples'
  | 'digrafo'
  | 'encontro-consonantal'
  | 'coda-consonantal'
  | 'nasal';

export type SyllablePatternId =
  | 'SIMPLES'
  | 'VOGAIS'
  | 'MLV'
  | 'NH'
  | 'LH'
  | 'CH'
  | 'BR'
  | 'PR'
  | 'TR'
  | 'ÃO'
  | 'RR'
  | 'SS'
  | 'CR'
  | 'DR'
  | 'FR'
  | 'GR'
  | 'VR'
  | 'BL'
  | 'CL'
  | 'FL'
  | 'GL'
  | 'PL'
  | 'AR-UR'
  | 'AL-UL'
  | 'AN-UN'
  | 'AM-UM';

export type ErrorProfile = 'A' | 'B' | 'C' | 'D' | 'E';

export type HintLevel = 0 | 1 | 2 | 3;

export type ContentTag =
  | 'estudio'
  | 'princesas'
  | 'capivaras'
  | 'bichinhos'
  | 'natureza'
  | 'alimentos'
  | 'flores'
  | 'descobertas'
  | 'cotidiano';

export interface WordItem {
  id: string;
  word: string;
  syllables: string[];
  targetPattern: SyllablePatternId;
  targetSyllableIndex: number;
  highlightCluster: string;
  audioUrl?: string;
  syllableAudioUrls?: string[];
  illustrationId: string;
  worldAffinity: WorldId[];
  tags: ContentTag[];
  friendlySentence: string;
  isNovelTransferWord?: boolean;
  difficulty: 1 | 2 | 3;
}

export interface ContrastivePair {
  id: string;
  patternId: SyllablePatternId;
  simpleSyllable: string;
  complexSyllable: string;
  simpleWord: string;
  complexWord: string;
  tip: string;
}

export interface PatternModule {
  id: SyllablePatternId;
  label: string;
  category: PatternCategory;
  availableInMvp: boolean;
  hostCharacter: TorajoCharacterId;
  exampleSyllables: string[];
  phoneticExplanation: string;
  alternativeExplanation: string;
  order: number;
}

export interface PatternMastery {
  patternId: SyllablePatternId;
  attempts: number;
  correctAttempts: number;
  independentCorrect: number;
  consecutiveErrors: number;
  hintsUsed: number;
  errorCounts: Record<ErrorProfile, number>;
  mastered: boolean;
  /** Dias (AAAA-MM-DD) com acerto sem ajuda — domínio exige dias diferentes. */
  independentDays?: string[];
  nextReviewAt: string;
  lastPracticedAt?: string;
}

export interface SessionRecord {
  id: string;
  worldId: WorldId;
  patternId: SyllablePatternId;
  durationSeconds: number;
  wordsCompleted: string[];
  starsEarned: number;
  coinsEarned: number;
  completedAt: string;
}

export interface ChildProfile {
  id: string;
  nickname: string;
  ageYears: number;
  favoriteWorld: WorldId;
  avatarBadgeColor: string;
  assessmentCompleted: boolean;
  audioVolume: number;
  audioRate: number;
}

export interface CollectedWordEntry {
  wordId: string;
  readWithoutImage: boolean;
  unlockedAt: string;
}

export interface ShopItem {
  id: string;
  title: string;
  description: string;
  cost: number;
  category: 'cenario' | 'item' | 'moldura';
  accentClass: string;
  previewSymbol: string;
}

export interface MissionDefinition {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  hostCharacter: TorajoCharacterId;
}

export interface AppState {
  profile: ChildProfile;
  mastery: Record<string, PatternMastery>;
  collectedWords: Record<string, CollectedWordEntry>;
  unlockedMedals: string[];
  unlockedPatterns: SyllablePatternId[];
  stars: number;
  coins: number;
  ownedShopItems: string[];
  equippedShopItemId: string;
  claimedMissions: string[];
  sessions: SessionRecord[];
  activePatternId: SyllablePatternId;
  /** Redesenho mobile: estrelas gastáveis no Álbum (acessórios). */
  albumStars?: number;
  ownedAccessories?: string[];
  equippedAccessoryId?: string | null;
  /** Paradas concluídas por mundo (0–8). */
  trailProgress?: Record<string, number>;
  /** Migração moedas/medalhas/missões → álbum já aplicada. */
  redesignMigrated?: boolean;
  /** Última ordem dos minijogos (nunca repetir duas vezes seguidas). */
  lastMinigameOrder?: string[];
  /** Minijogos cuja mãozinha de demonstração já foi mostrada. */
  minigameDemosSeen?: string[];
  /** Itens usados nas últimas sessões (evitar repetir; máx. 3 sessões). */
  recentSessionItems?: string[][];
  /** Itens errados que devem voltar nas próximas sessões. */
  errorItems?: string[];
  lastSavedAt: string;
}

export interface WorldConfig {
  id: WorldId;
  title: string;
  subtitle: string;
  everydayStoryIntro: string;
  bannerImage: string;
  accentBgClass: string;
  accentTextClass: string;
  accentButtonClass: string;
  borderClass: string;
  requiredStarsToExplore: number;
}
