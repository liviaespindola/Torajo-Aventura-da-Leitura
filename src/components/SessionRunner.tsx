import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  PauseCircle,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  Eye,
} from 'lucide-react';
import { COMPANION_PHRASES, TORAJO_CAST } from '../data/assets.ts';
import { CONTRASTIVE_PAIRS, PATTERN_MODULES } from '../data/curriculum.ts';
import { WORLDS } from '../data/worlds.ts';
import {
  MVP_PATTERNS,
  calculateHintLevel,
  getNextPatternToUnlock,
  selectNextSessionPlan,
} from '../engine/adaptiveEngine.ts';
import { audioEngine, type ActiveSyllablePlayback, type AudioStatusInfo } from '../engine/audioEngine.ts';
import {
  hasCustomSyllableWav,
  listCustomAudioKeys,
  subscribeCustomAudioChanges,
} from '../engine/customAudioStore.ts';
import { soundFx } from '../engine/soundFx.ts';
import type {
  AppState,
  ErrorProfile,
  HintLevel,
  SyllablePatternId,
  TorajoCharacterId,
  WordItem,
  WorldId,
} from '../types/pedagogy.ts';
import { CharacterCompanion } from './CharacterCompanion.tsx';
import { WordIllustration } from './WordIllustration.tsx';
import { WordSyllableReader } from './WordSyllableReader.tsx';

export interface SessionSummaryPayload {
  patternId: SyllablePatternId;
  worldId: WorldId;
  durationSeconds: number;
  wordsCompleted: string[];
  starsEarned: number;
  coinsEarned: number;
  /** Fração de acertos sem ajuda (0–1); libera a próxima parada se ≥ 0,8. */
  independentRatio?: number;
  /** Parada da trilha jogada (0–7), quando a sessão vem de um mundo. */
  stopIndex?: number;
  /** Ordem dos minijogos nesta sessão (para não repetir na próxima). */
  minigameOrder?: string[];
  /** Itens sorteados nesta sessão (evitar nas 3 próximas). */
  sessionItemIds?: string[];
  /** Itens errados nesta sessão (devem voltar). */
  errorItemIds?: string[];
}

interface SessionRunnerProps {
  appState: AppState;
  worldId: WorldId;
  forcedPatternId?: SyllablePatternId;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  onRecordAttempt: (
    patternId: SyllablePatternId,
    success: boolean,
    hintLevel: HintLevel,
    errorType?: ErrorProfile,
    unlockedWord?: { wordId: string; readWithoutImage: boolean },
  ) => void;
  onAwardCoins: (amount: number) => void;
  onSessionAchieved: (summary: SessionSummaryPayload) => void;
  onGoToNextPattern: (nextPatternId: SyllablePatternId) => void;
  onGoToAlbum: () => void;
  onPauseExit: () => void;
}

type Stage = 'review' | 'explain' | 'contrast' | 'blend' | 'novel' | 'done';

function shuffleRandom<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Embaralha garantindo que as peças nunca comecem já na ordem certa. */
function shufflePieces<T extends { originalIdx: number }>(items: T[]): T[] {
  if (items.length < 2) return [...items];
  let out = shuffleRandom(items);
  let guard = 0;
  const isIdentity = (list: T[]) => list.every((item, i) => item.originalIdx === i);
  while (isIdentity(out) && guard++ < 20) out = shuffleRandom(items);
  if (isIdentity(out)) [out[0], out[1]] = [out[1], out[0]];
  return out;
}

function normalizeWordId(word: string): string {
  return word
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export const SessionRunner: React.FC<SessionRunnerProps> = ({
  appState,
  worldId,
  forcedPatternId,
  customAssets,
  onRecordAttempt,
  onAwardCoins,
  onSessionAchieved,
  onGoToNextPattern,
  onGoToAlbum,
  onPauseExit,
}) => {
  const plan = useMemo(
    () => selectNextSessionPlan(appState, worldId, forcedPatternId),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [worldId, forcedPatternId],
  );

  const patternModule = PATTERN_MODULES.find((m) => m.id === plan.patternId)!;
  const hostChar = TORAJO_CAST[patternModule.hostCharacter];
  const contrastivePair =
    CONTRASTIVE_PAIRS.find((p) => p.patternId === plan.patternId) ?? CONTRASTIVE_PAIRS[0];
  const world = WORLDS[worldId];

  const [startedAt] = useState(() => Date.now());
  const [stage, setStage] = useState<Stage>('review');
  const [blendIndex, setBlendIndex] = useState(0);

  const activeWord: WordItem = plan.guidedWords[blendIndex] ?? plan.guidedWords[0];
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [attemptCount, setAttemptCount] = useState(0);
  const [blendSolved, setBlendSolved] = useState(false);
  const [fluencyConfirmed, setFluencyConfirmed] = useState(false);
  const [companionMsg, setCompanionMsg] = useState(
    `${hostChar.name}: ${COMPANION_PHRASES.welcome[0]}`,
  );

  const [contrastSolved, setContrastSolved] = useState(false);
  const [novelRevealed, setNovelRevealed] = useState(false);
  const [novelConfirmed, setNovelConfirmed] = useState(false);
  const [completedWords, setCompletedWords] = useState<string[]>([]);
  const [sessionErrors, setSessionErrors] = useState(0);
  const [sessionCoinsEarned, setSessionCoinsEarned] = useState(0);
  const [coinPopup, setCoinPopup] = useState<{ id: number; amount: number } | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    id: number;
    type: 'success' | 'retry';
    text: string;
  } | null>(null);
  const [audioStatus, setAudioStatus] = useState<AudioStatusInfo>(() => audioEngine.getStatus());
  const [customAudioKeys, setCustomAudioKeys] = useState<Set<string>>(() => new Set());
  const [activeSyllableStep, setActiveSyllableStep] = useState<ActiveSyllablePlayback>({
    syllableIndex: null,
  });

  const achievedSavedRef = useRef(false);

  useEffect(() => {
    const refreshKeys = () => {
      listCustomAudioKeys().then((keys) => setCustomAudioKeys(new Set(keys)));
    };
    refreshKeys();
    const unsubAudio = subscribeCustomAudioChanges(refreshKeys);
    const unsubStatus = audioEngine.subscribeStatus(setAudioStatus);
    const unsubStep = audioEngine.subscribeActiveSyllableStep(setActiveSyllableStep);
    return () => {
      unsubAudio();
      unsubStatus();
      unsubStep();
    };
  }, []);

  const mastery = appState.mastery[plan.patternId];
  const currentHintLevel = calculateHintLevel(attemptCount, mastery?.consecutiveErrors ?? 0);

  const nextUnlockId = useMemo(
    () => getNextPatternToUnlock(appState.unlockedPatterns, plan.patternId),
    [appState.unlockedPatterns, plan.patternId],
  );
  const nextUnlockModule = nextUnlockId
    ? PATTERN_MODULES.find((m) => m.id === nextUnlockId)
    : undefined;

  const currentMvpIdx = MVP_PATTERNS.indexOf(plan.patternId);
  const hasSequentialNext = currentMvpIdx >= 0 && currentMvpIdx + 1 < MVP_PATTERNS.length;
  const sequentialNextId: SyllablePatternId = hasSequentialNext
    ? MVP_PATTERNS[currentMvpIdx + 1]
    : MVP_PATTERNS[0];
  const sequentialNextModule =
    PATTERN_MODULES.find((m) => m.id === sequentialNextId) ?? PATTERN_MODULES[0];

  const contrastTargetWord = useMemo(
    () => (Math.random() < 0.5 ? contrastivePair.simpleWord : contrastivePair.complexWord),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contrastivePair.id],
  );
  const contrastOptions = useMemo(
    () => shuffleRandom([contrastivePair.simpleWord, contrastivePair.complexWord]),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contrastivePair.id],
  );
  const contrastTargetSyllable =
    contrastTargetWord === contrastivePair.complexWord
      ? contrastivePair.complexSyllable
      : contrastivePair.simpleSyllable;

  const shuffledSyllables = useMemo(() => {
    const tagged = activeWord.syllables.map((syl, idx) => ({ syl, originalIdx: idx }));
    return shufflePieces(tagged);
  }, [activeWord, plan.patternId]);

  const showFeedback = (type: 'success' | 'retry', text: string) => {
    const id = Date.now();
    setFeedbackBanner({ id, type, text });
    window.setTimeout(() => {
      setFeedbackBanner((curr) => (curr?.id === id ? null : curr));
    }, 2400);
  };

  const triggerHitFeedback = (detailText?: string) => {
    soundFx.playSuccessChime();
    showFeedback('success', detailText ? `Você acertou! ${detailText}` : 'Você acertou!');
  };

  const triggerMissFeedback = (detailText?: string) => {
    soundFx.playGentleTryAgain();
    showFeedback('retry', detailText ? `Quase! Tente de novo · ${detailText}` : 'Quase! Tente de novo');
  };

  const grantCoins = (amount: number) => {
    setSessionCoinsEarned((prev) => prev + amount);
    onAwardCoins(amount);
    soundFx.playCoinChime();
    setCoinPopup({ id: Date.now(), amount });
    window.setTimeout(() => {
      setCoinPopup((curr) => (curr && Date.now() - curr.id >= 1100 ? null : curr));
    }, 1250);
  };

  useEffect(() => {
    if (stage === 'explain') {
      const text = plan.shouldUseAlternativeExplanation
        ? patternModule.alternativeExplanation
        : patternModule.phoneticExplanation;
      setCompanionMsg(plan.interventionNote ? `${plan.interventionNote} ${text}` : text);
    }
  }, [stage, patternModule, plan.shouldUseAlternativeExplanation, plan.interventionNote]);

  // Salva conquista automaticamente ao alcançar a tela final e anuncia o próximo passo
  useEffect(() => {
    if (stage !== 'done' || achievedSavedRef.current) return;
    achievedSavedRef.current = true;

    const durationSeconds = Math.max(30, Math.round((Date.now() - startedAt) / 1000));
    onSessionAchieved({
      patternId: plan.patternId,
      worldId,
      durationSeconds,
      wordsCompleted: completedWords,
      starsEarned: sessionErrors === 0 ? 3 : sessionErrors <= 2 ? 2 : 1,
      coinsEarned: sessionCoinsEarned + 20,
      independentRatio:
        completedWords.length + sessionErrors > 0
          ? completedWords.length / (completedWords.length + sessionErrors)
          : 1,
    });

    soundFx.playLevelComplete();
    audioEngine.speakWithCharacterVoice({
      characterId: patternModule.hostCharacter,
      text: 'Parabéns! Você conquistou esta fase! Toque aqui para continuar.',
      context: 'feedback',
    });
  }, [
    stage,
    startedAt,
    plan.patternId,
    worldId,
    completedWords,
    sessionErrors,
    sessionCoinsEarned,
    onSessionAchieved,
    patternModule.hostCharacter,
  ]);

  const resetBlendForNextWord = (nextIdx: number) => {
    setBlendIndex(nextIdx);
    setPickedIndices([]);
    setAttemptCount(0);
    setBlendSolved(false);
    setFluencyConfirmed(false);
    setFeedbackBanner(null);
  };

  const handlePickSyllable = (originalIdx: number) => {
    if (blendSolved || pickedIndices.includes(originalIdx)) return;

    const expectedIdx = pickedIndices.length;
    const pickedSyl = activeWord.syllables[originalIdx];

    if (originalIdx === expectedIdx) {
      const nextPicked = [...pickedIndices, originalIdx];
      setPickedIndices(nextPicked);

      // Fala a sílaba dentro do contexto da palavra inteira
      audioEngine.playSyllable(pickedSyl, {
        wordContext: activeWord.word,
        wordId: activeWord.id,
        syllableIndex: originalIdx,
        characterId: patternModule.hostCharacter,
        audioUrl: activeWord.syllableAudioUrls?.[originalIdx],
      });

      if (nextPicked.length === activeWord.syllables.length) {
        setBlendSolved(true);
        triggerHitFeedback(`${activeWord.word}!`);
        grantCoins(10);
        setCompanionMsg(
          `Você acertou! ${activeWord.syllables.join(' + ')} forma ${activeWord.word}!`,
        );
        // Entra na fila sequencial: espera a última sílaba terminar antes de tocar a palavra inteira
        audioEngine.playWord(activeWord.word, {
          wordId: activeWord.id,
          characterId: patternModule.hostCharacter,
          audioUrl: activeWord.audioUrl,
          slow: false,
        });
        onRecordAttempt(plan.patternId, true, currentHintLevel, undefined, {
          wordId: activeWord.id,
          readWithoutImage: false,
        });
        setCompletedWords((prev) => (prev.includes(activeWord.id) ? prev : [...prev, activeWord.id]));
      } else {
        triggerHitFeedback();
      }
    } else {
      setSessionErrors((e) => e + 1);
      const nextAttempt = attemptCount + 1;
      setAttemptCount(nextAttempt);
      const nextHint = calculateHintLevel(nextAttempt, mastery?.consecutiveErrors ?? 0);
      const errorType: ErrorProfile = nextAttempt === 1 ? 'C' : nextAttempt === 2 ? 'B' : 'A';
      onRecordAttempt(plan.patternId, false, nextHint, errorType);

      const expectedSyl = activeWord.syllables[expectedIdx];
      triggerMissFeedback(`Vamos ouvir "${expectedSyl}"`);

      if (nextHint === 1) {
        setCompanionMsg(
          `Quase! Tente de novo. Olhe o destaque amarelo para achar "${expectedSyl}".`,
        );
      } else if (nextHint === 2) {
        setCompanionMsg(`Quase! Tente de novo — ouça o som de "${expectedSyl}" com atenção.`);
      } else {
        setCompanionMsg(
          `Quase! Tente de novo: toque em "${expectedSyl}" e fale comigo!`,
        );
      }

      // Toca o som escolhido e depois o esperado, na fila sequencial.
      void audioEngine
        .playSyllable(pickedSyl, {
          wordContext: activeWord.word,
          wordId: activeWord.id,
          syllableIndex: originalIdx,
          characterId: patternModule.hostCharacter,
          audioUrl: activeWord.syllableAudioUrls?.[originalIdx],
        })
        .then(() =>
          audioEngine.playSyllable(expectedSyl, {
        wordContext: activeWord.word,
        wordId: activeWord.id,
        syllableIndex: expectedIdx,
        characterId: patternModule.hostCharacter,
            audioUrl: activeWord.syllableAudioUrls?.[expectedIdx],
          }),
        );
    }
  };

  const handleAdvanceAfterBlend = () => {
    setFeedbackBanner(null);
    if (blendIndex + 1 < plan.guidedWords.length) {
      resetBlendForNextWord(blendIndex + 1);
      setCompanionMsg('Uau! Você está aprendendo muito! Vamos montar a próxima!');
    } else {
      setStage('novel');
      setCompanionMsg(
        'Desafio especial! Tente ler esta palavra nova antes de olhar o desenho!',
      );
    }
  };

  const progressPercent =
    stage === 'review'
      ? 16
      : stage === 'explain'
      ? 34
      : stage === 'contrast'
      ? 54
      : stage === 'blend'
      ? 74
      : stage === 'novel'
      ? 92
      : 100;

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 pb-12">
      {/* HUD de jogo limpo */}
      <div className="relative flex items-center justify-between gap-3 rounded-3xl border-2 border-slate-200 bg-white p-3.5 shadow-sm">
        <button
          type="button"
          onClick={() => {
            audioEngine.stop();
            onPauseExit();
          }}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-2 border-slate-200 border-b-4 bg-slate-50 px-3 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-100 active:translate-y-0.5 active:border-b-2 whitespace-nowrap shrink-0"
        >
          <PauseCircle className="h-4 w-4" />
          Sair
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-xs font-extrabold text-slate-600">
            <span className="truncate">
              {patternModule.label} · {world.title.split('·')[0].trim()}
            </span>
            <span className="tabular-nums text-emerald-700">{progressPercent}%</span>
          </div>
          <div className="mt-1.5 h-4 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 p-0.5">
            <div
              className="h-full rounded-xl bg-gradient-to-r from-emerald-400 to-emerald-500 transition-[width] duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5 rounded-2xl border-2 border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-black text-amber-900 tabular-nums whitespace-nowrap shrink-0">
          <Coins className="h-4 w-4 text-amber-500" />
          <span>{appState.coins}</span>
        </div>

        {coinPopup && (
          <div
            key={coinPopup.id}
            className="animate-pop-coin pointer-events-none absolute -bottom-3 right-5 z-20 flex items-center gap-1 rounded-2xl border-2 border-amber-400 bg-amber-300 px-3 py-1 text-xs font-black text-amber-950 shadow-md"
          >
            <Coins className="h-3.5 w-3.5" />+{coinPopup.amount} moedas!
          </div>
        )}
      </div>

      {/* Aviso de voz pt-BR caso o dispositivo esteja offline sem pacote pt-BR */}
      {audioStatus.ptBrNotice && (
        <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-950">
          {audioStatus.ptBrNotice}
        </div>
      )}

      {/* Guia reagindo ao desempenho */}
      <CharacterCompanion
        worldId={worldId}
        characterId={worldId === 'universo-torajo' ? patternModule.hostCharacter : undefined}
        message={companionMsg}
        compact
        customAssets={customAssets}
      />

      {/* Feedback visível e animado de acerto ou tentativa */}
      {feedbackBanner && (
        <div
          key={feedbackBanner.id}
          className={`flex items-center justify-center gap-2.5 rounded-2xl border-2 px-5 py-3 text-center text-base font-black shadow-sm ${
            feedbackBanner.type === 'success'
              ? 'animate-celebrate-pop border-emerald-400 bg-emerald-100 text-emerald-950'
              : 'animate-gentle-shake border-amber-400 bg-amber-100 text-amber-950'
          }`}
        >
          {feedbackBanner.type === 'success' ? (
            <Sparkles className="h-5 w-5 text-emerald-700" />
          ) : (
            <Volume2 className="h-5 w-5 text-amber-800" />
          )}
          <span>{feedbackBanner.text}</span>
        </div>
      )}

      {/* ETAPA 1: REVISÃO BREVE */}
      {stage === 'review' && (
        <section className="rounded-3xl border-2 border-sky-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-black text-slate-900">Toque para ouvir</h2>
              <button
                type="button"
                onClick={() =>
                  audioEngine.speakWithCharacterVoice({
                    characterId: patternModule.hostCharacter,
                    text: 'Toque nas sílabas ou na palavra para ouvir cada som na ordem certa.',
                    context: 'instruction',
                    voiceConfig: { interrupt: true },
                  })
                }
                aria-label="Ouvir instrução"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            <span className="text-xs font-extrabold text-sky-700 tabular-nums">1 de 5</span>
          </div>

          <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
            <WordIllustration
              illustrationId={plan.reviewWord.illustrationId}
              word={plan.reviewWord.word}
              sizeClass="h-40 w-40"
            />
            <div className="w-full flex-1 space-y-4">
              <WordSyllableReader
                word={plan.reviewWord.word}
                wordId={plan.reviewWord.id}
                syllables={plan.reviewWord.syllables}
                characterId={patternModule.hostCharacter}
                customAudioKeys={customAudioKeys}
                syllableAudioUrls={plan.reviewWord.syllableAudioUrls}
                wordAudioUrl={plan.reviewWord.audioUrl}
                highlightIndex={plan.reviewWord.targetSyllableIndex}
              />
              <div className="flex flex-wrap justify-center gap-2.5 sm:justify-start">
                <button
                  type="button"
                  onClick={() =>
                    audioEngine.speakWithCharacterVoice({
                      characterId: patternModule.hostCharacter,
                      text: plan.reviewWord.word,
                      context: 'word',
                      voiceConfig: {
                        wordId: plan.reviewWord.id,
                        audioUrl: plan.reviewWord.audioUrl,
                        interrupt: true,
                      },
                    })
                  }
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-sky-300 border-b-4 bg-sky-50 px-4 py-2 text-sm font-extrabold text-sky-900 hover:bg-sky-100 active:translate-y-0.5 active:border-b-2"
                >
                  <Volume2 className="h-4 w-4" />
                  Palavra inteira ({plan.reviewWord.word})
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setFeedbackBanner(null);
              setStage('explain');
            }}
            className="mt-6 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3 text-lg font-black text-white transition-all hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2"
          >
            CONTINUAR <ArrowRight className="h-5 w-5" />
          </button>
        </section>
      )}

      {/* ETAPA 2: DESCOBERTA EXPLÍCITA */}
      {stage === 'explain' && (
        <section className="rounded-3xl border-2 border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-2xl font-black text-slate-900">
              Ouça as sílabas de {patternModule.id}
            </h2>
            <span className="text-xs font-extrabold text-emerald-700 tabular-nums">2 de 5</span>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3 sm:grid-cols-5">
            {patternModule.exampleSyllables.map((syl) => {
              const hasWav = hasCustomSyllableWav(customAudioKeys, syl);
              return (
                <button
                  key={syl}
                  type="button"
                  onClick={() =>
                    audioEngine.playSyllable(syl, {
                      characterId: patternModule.hostCharacter,
                      interrupt: true,
                    })
                  }
                  className="flex min-h-[84px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-emerald-300 border-b-4 bg-emerald-50 p-3 text-2xl font-black text-emerald-950 transition-all hover:bg-emerald-100 active:translate-y-0.5 active:border-b-2"
                >
                  <span>{syl}</span>
                  <Volume2 className={`h-5 w-5 ${hasWav ? 'text-emerald-700' : 'text-slate-300'}`} />
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={() =>
                audioEngine.speakWithCharacterVoice({
                  characterId: patternModule.hostCharacter,
                  text: plan.shouldUseAlternativeExplanation
                    ? patternModule.alternativeExplanation
                    : patternModule.phoneticExplanation,
                  context: 'explanation',
                  voiceConfig: { interrupt: true },
                })
              }
              className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 bg-slate-50 px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-100 active:translate-y-0.5 active:border-b-2"
            >
              <Volume2 className="h-4 w-4 text-emerald-700" />
              Ouvir explicação de {hostChar.name}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setFeedbackBanner(null);
              setStage('contrast');
              setCompanionMsg(contrastivePair.tip);
            }}
            className="mt-6 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3 text-lg font-black text-white hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2"
          >
            PRÓXIMO DESAFIO <ArrowRight className="h-5 w-5" />
          </button>
        </section>
      )}

      {/* ETAPA 3: PARES CONTRASTIVOS */}
      {stage === 'contrast' && (
        <section className="rounded-3xl border-2 border-indigo-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-black text-slate-900">Qual palavra você ouviu?</h2>
              <button
                type="button"
                onClick={() =>
                  audioEngine.speakWithCharacterVoice({
                    characterId: patternModule.hostCharacter,
                    text: 'Qual palavra você ouviu?',
                    context: 'question',
                    voiceConfig: { interrupt: true },
                  })
                }
                aria-label="Ouvir pergunta"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            <span className="text-xs font-extrabold text-indigo-700 tabular-nums">3 de 5</span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() =>
                audioEngine.speakWithCharacterVoice({
                  characterId: patternModule.hostCharacter,
                  text: contrastTargetWord,
                  context: 'word',
                  voiceConfig: {
                    wordId: normalizeWordId(contrastTargetWord),
                    slow: true,
                    interrupt: true,
                  },
                })
              }
              className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-6 py-2.5 text-base font-black text-white hover:bg-sky-600 active:translate-y-0.5 active:border-b-2"
            >
              <Volume2 className="h-5 w-5" />
              Ouvir a palavra
            </button>

            <button
              type="button"
              onClick={() =>
                audioEngine.speakWithCharacterVoice({
                  characterId: patternModule.hostCharacter,
                  text: contrastivePair.tip,
                  context: 'hint',
                  voiceConfig: { interrupt: true },
                })
              }
              className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl border-2 border-indigo-200 border-b-4 bg-indigo-50 px-4 py-2.5 text-sm font-extrabold text-indigo-900 hover:bg-indigo-100 active:translate-y-0.5 active:border-b-2"
            >
              <Volume2 className="h-4 w-4" />
              Ouvir dica de {hostChar.name}
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {contrastOptions.map((optionWord) => {
              const isTarget = optionWord === contrastTargetWord;
              return (
                <button
                  key={optionWord}
                  type="button"
                  onClick={() => {
                    if (isTarget) {
                      if (!contrastSolved) {
                        grantCoins(10);
                      }
                      triggerHitFeedback(
                        `${contrastTargetWord} tem ${contrastTargetSyllable}!`,
                      );
                      setContrastSolved(true);
                      setCompanionMsg(
                        `Você acertou! ${contrastTargetWord} tem ${contrastTargetSyllable}!`,
                      );
                      audioEngine.playWord(contrastTargetWord, {
                        wordId: normalizeWordId(contrastTargetWord),
                        characterId: patternModule.hostCharacter,
                      });
                      onRecordAttempt(plan.patternId, true, 0);
                    } else {
                      setSessionErrors((e) => e + 1);
                      triggerMissFeedback(`Ouça ${contrastTargetSyllable}`);
                      setCompanionMsg(
                        `Quase! Essa é ${optionWord}. Agora ouça a que eu falei, procurando ${contrastTargetSyllable}!`,
                      );
                      onRecordAttempt(plan.patternId, false, 1, 'B');
                      // Toca primeiro o som escolhido e depois o esperado.
                      void audioEngine
                        .playWord(optionWord, {
                          wordId: normalizeWordId(optionWord),
                          characterId: patternModule.hostCharacter,
                          slow: true,
                        })
                        .then(() =>
                          audioEngine.playWord(contrastTargetWord, {
                            wordId: normalizeWordId(contrastTargetWord),
                            characterId: patternModule.hostCharacter,
                            slow: true,
                          }),
                        );
                    }
                  }}
                  className={`min-h-[86px] rounded-3xl border-2 border-b-4 p-4 text-3xl font-black tracking-wide transition-all active:translate-y-0.5 active:border-b-2 ${
                    contrastSolved && isTarget
                      ? 'animate-celebrate-pop border-emerald-500 bg-emerald-100 text-emerald-950'
                      : 'border-slate-300 bg-slate-50 text-slate-900 hover:border-sky-400 hover:bg-sky-50'
                  }`}
                >
                  {optionWord}
                </button>
              );
            })}
          </div>

          {contrastSolved && (
            <button
              type="button"
              onClick={() => {
                setFeedbackBanner(null);
                setStage('blend');
                setCompanionMsg('Agora junte as sílabas na ordem certa!');
              }}
              className="mt-6 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3 text-lg font-black text-white hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2"
            >
              MONTAR PALAVRAS <ArrowRight className="h-5 w-5" />
            </button>
          )}
        </section>
      )}

      {/* ETAPA 4: JUNTAR SÍLABAS */}
      {stage === 'blend' && (
        <section className="rounded-3xl border-2 border-emerald-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-black text-slate-900 sm:text-2xl">
              Monte a palavra ({blendIndex + 1}/{plan.guidedWords.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                setPickedIndices([]);
                setAttemptCount(0);
                setBlendSolved(false);
                setFluencyConfirmed(false);
                setFeedbackBanner(null);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Recomeçar
            </button>
          </div>

          <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row">
            <WordIllustration illustrationId={activeWord.illustrationId} word={activeWord.word} sizeClass="h-40 w-40" />
            <div className="flex flex-1 flex-wrap justify-center gap-2.5 sm:justify-start">
              <button
                type="button"
                onClick={() =>
                  audioEngine.playSyllablesThenWord(activeWord, patternModule.hostCharacter)
                }
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2 text-sm font-black text-white hover:bg-sky-600 active:translate-y-0.5 active:border-b-2"
              >
                <Volume2 className="h-4 w-4" /> Sílabas + palavra
              </button>
              <button
                type="button"
                onClick={() =>
                  audioEngine.playWord(activeWord.word, {
                    wordId: activeWord.id,
                    characterId: patternModule.hostCharacter,
                    audioUrl: activeWord.audioUrl,
                    slow: false,
                  })
                }
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 bg-slate-50 px-4 py-2 text-sm font-bold text-slate-800 hover:bg-slate-100 active:translate-y-0.5 active:border-b-2"
              >
                <Volume2 className="h-4 w-4" /> Ouvir inteira
              </button>
            </div>
          </div>

          {/* Espaços de encaixe */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3 rounded-3xl border-2 border-slate-200 bg-slate-50 p-4 sm:p-5">
            {activeWord.syllables.map((syl, slotIdx) => {
              const filled = slotIdx < pickedIndices.length;
              const isTargetHighlight =
                currentHintLevel >= 1 && slotIdx === pickedIndices.length && !blendSolved;
              const isDemonstrated = currentHintLevel >= 3 && slotIdx === pickedIndices.length;
              const isPlayingNow =
                activeSyllableStep.syllableIndex === slotIdx &&
                (activeSyllableStep.wordId === activeWord.id ||
                  activeSyllableStep.word === activeWord.word);

              return (
                <button
                  key={slotIdx}
                  type="button"
                  disabled={!filled}
                  onClick={() =>
                    filled &&
                    audioEngine.playSyllable(syl, {
                      wordContext: activeWord.word,
                      wordId: activeWord.id,
                      syllableIndex: slotIdx,
                      characterId: patternModule.hostCharacter,
                      audioUrl: activeWord.syllableAudioUrls?.[slotIdx],
                      interrupt: true,
                    })
                  }
                  className={`flex min-h-[68px] min-w-[84px] items-center justify-center rounded-2xl border-2 px-4 text-3xl font-black transition-all ${
                    isPlayingNow
                      ? 'scale-105 border-sky-600 border-b-4 bg-sky-500 text-white shadow-md'
                      : filled
                      ? 'animate-celebrate-pop border-emerald-500 border-b-4 bg-emerald-100 text-emerald-950'
                      : isTargetHighlight
                      ? 'border-amber-500 bg-amber-100 text-amber-950'
                      : 'border-dashed border-slate-300 bg-white text-slate-300'
                  }`}
                >
                  {filled ? syl : isDemonstrated ? syl : '?'}
                </button>
              );
            })}
          </div>

          {/* Peças de sílabas */}
          {!blendSolved && (
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {shuffledSyllables.map((item) => {
                const used = pickedIndices.includes(item.originalIdx);
                const nextExpected = pickedIndices.length;
                const highlightHint = currentHintLevel >= 1 && item.originalIdx === nextExpected;

                return (
                  <button
                    key={item.originalIdx}
                    type="button"
                    disabled={used}
                    onClick={() => handlePickSyllable(item.originalIdx)}
                    className={`min-h-[68px] min-w-[92px] rounded-2xl border-2 border-b-4 px-5 py-3 text-3xl font-black transition-all active:translate-y-0.5 active:border-b-2 ${
                      used
                        ? 'border-slate-200 bg-slate-100 text-slate-300'
                        : highlightHint
                        ? 'border-amber-500 bg-amber-200 text-slate-950 shadow-sm'
                        : 'border-sky-300 bg-white text-slate-900 shadow-sm hover:border-sky-400 hover:bg-sky-50'
                    }`}
                  >
                    {item.syl}
                  </button>
                );
              })}
            </div>
          )}

          {/* Leitura contínua */}
          {blendSolved && (
            <div className="animate-celebrate-pop mt-5 space-y-4 rounded-3xl border-2 border-emerald-300 bg-emerald-50 p-5 text-center">
              <div className="text-left">
                <WordSyllableReader
                  word={activeWord.word}
                  wordId={activeWord.id}
                  syllables={activeWord.syllables}
                  characterId={patternModule.hostCharacter}
                  customAudioKeys={customAudioKeys}
                  syllableAudioUrls={activeWord.syllableAudioUrls}
                  wordAudioUrl={activeWord.audioUrl}
                  highlightIndex={activeWord.targetSyllableIndex}
                />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <p className="text-base font-medium text-emerald-900">{activeWord.friendlySentence}</p>
                <button
                  type="button"
                  onClick={() =>
                    audioEngine.speakWithCharacterVoice({
                      characterId: patternModule.hostCharacter,
                      text: activeWord.friendlySentence,
                      context: 'explanation',
                      voiceConfig: { interrupt: true },
                    })
                  }
                  aria-label="Ouvir frase"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100"
                >
                  <Volume2 className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-1">
                {!fluencyConfirmed ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFluencyConfirmed(true);
                      triggerHitFeedback('Leitura em voz alta!');
                      setCompanionMsg('Você acertou! Está lendo cada vez melhor!');
                    }}
                    className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-2 text-base font-black text-white hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2"
                  >
                    <CheckCircle2 className="h-5 w-5" /> Li em voz alta!
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleAdvanceAfterBlend}
                    className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-6 py-2 text-base font-black text-white hover:bg-sky-600 active:translate-y-0.5 active:border-b-2"
                  >
                    CONTINUAR <ArrowRight className="h-5 w-5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ETAPA 5: LEITURA INDEPENDENTE */}
      {stage === 'novel' && (
        <section className="rounded-3xl border-2 border-orange-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-2xl font-black text-slate-900">Tente ler esta palavra nova!</h2>
              <button
                type="button"
                onClick={() =>
                  audioEngine.speakWithCharacterVoice({
                    characterId: patternModule.hostCharacter,
                    text: 'Tente ler esta palavra nova antes de olhar o desenho!',
                    context: 'instruction',
                    voiceConfig: { interrupt: true },
                  })
                }
                aria-label="Ouvir instrução"
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            <span className="text-xs font-extrabold text-orange-700 tabular-nums">5 de 5</span>
          </div>

          <div className="my-5 rounded-3xl border-2 border-slate-200 bg-slate-50 p-4 sm:p-5">
            <WordSyllableReader
              word={plan.novelTransferWord.word}
              wordId={plan.novelTransferWord.id}
              syllables={plan.novelTransferWord.syllables}
              characterId={patternModule.hostCharacter}
              customAudioKeys={customAudioKeys}
              syllableAudioUrls={plan.novelTransferWord.syllableAudioUrls}
              wordAudioUrl={plan.novelTransferWord.audioUrl}
              highlightIndex={plan.novelTransferWord.targetSyllableIndex}
            />
          </div>

          {!novelRevealed ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setNovelRevealed(true);
                  setNovelConfirmed(true);
                  triggerHitFeedback('Leitura independente!');
                  grantCoins(15);
                  audioEngine.playSyllablesThenWord(
                    plan.novelTransferWord,
                    patternModule.hostCharacter,
                  );
                  onRecordAttempt(plan.patternId, true, 0, undefined, {
                    wordId: plan.novelTransferWord.id,
                    readWithoutImage: true,
                  });
                  setCompletedWords((prev) =>
                    prev.includes(plan.novelTransferWord.id)
                      ? prev
                      : [...prev, plan.novelTransferWord.id],
                  );
                  setCompanionMsg(
                    'Você acertou! Leu sozinha antes mesmo de olhar o desenho!',
                  );
                }}
                className="flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-5 py-3 text-base font-black text-white hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2"
              >
                <CheckCircle2 className="h-5 w-5" />
                Li sozinha! Ver desenho
              </button>
              <button
                type="button"
                onClick={() => {
                  setNovelRevealed(true);
                  setNovelConfirmed(false);
                  grantCoins(5);
                  audioEngine.playSyllablesThenWord(
                    plan.novelTransferWord,
                    patternModule.hostCharacter,
                  );
                  onRecordAttempt(plan.patternId, false, 2, 'E', {
                    wordId: plan.novelTransferWord.id,
                    readWithoutImage: false,
                  });
                  setCompletedWords((prev) =>
                    prev.includes(plan.novelTransferWord.id)
                      ? prev
                      : [...prev, plan.novelTransferWord.id],
                  );
                  setCompanionMsg('Sem pressa! Ouvir cada sílaba e olhar juntos ajuda muito!');
                }}
                className="flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 bg-slate-50 px-5 py-3 text-base font-extrabold text-slate-800 hover:bg-slate-100 active:translate-y-0.5 active:border-b-2"
              >
                <Eye className="h-5 w-5" />
                Ouvir e ver a figura
              </button>
            </div>
          ) : (
            <div className="space-y-4 text-center">
              <div className="mx-auto max-w-xs">
                <WordIllustration
                  illustrationId={plan.novelTransferWord.illustrationId}
                  word={plan.novelTransferWord.word}
                  sizeClass="h-40 w-40"
                />
              </div>
              <p className="text-base font-medium text-slate-700">
                {plan.novelTransferWord.friendlySentence}
              </p>
              {novelConfirmed && (
                <p className="text-sm font-extrabold text-emerald-700">
                  Selo de Leitura Independente conquistado!
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setFeedbackBanner(null);
                  setStage('done');
                }}
                className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-amber-600 bg-amber-400 px-6 py-3 text-lg font-black text-amber-950 hover:bg-amber-500 active:translate-y-0.5 active:border-b-2"
              >
                <Star className="h-5 w-5 fill-amber-950" /> RECEBER RECOMPENSA
              </button>
            </div>
          )}
        </section>
      )}

      {/* ETAPA 6: CELEBRAÇÃO COM BOTÃO DIRETO PRÓXIMA FASE */}
      {stage === 'done' && (
        <section className="animate-celebrate-pop rounded-3xl border-2 border-amber-300 bg-white p-7 text-center shadow-sm">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border-2 border-amber-300 bg-amber-100 text-amber-600">
            <Trophy className="h-10 w-10" />
          </div>
          <h2 className="mt-4 text-3xl font-black text-slate-900">
            Você acertou tudo, {appState.profile.nickname}!
          </h2>
          <p className="mt-2 text-base font-medium text-slate-600">
            Você e {hostChar.name} conquistaram a fase <strong>{patternModule.label}</strong>!
            Progresso salvo automaticamente.
          </p>

          <div className="mt-6 grid grid-cols-2 gap-4">
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
              <p className="text-xs font-extrabold uppercase text-amber-800">Estrelas</p>
              <p className="mt-1 flex items-center justify-center gap-1.5 text-2xl font-black text-amber-900 tabular-nums">
                <Star className="h-6 w-6 fill-amber-400 text-amber-500" /> +3
              </p>
            </div>
            <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4">
              <p className="text-xs font-extrabold uppercase text-emerald-800">Moedas</p>
              <p className="mt-1 flex items-center justify-center gap-1.5 text-2xl font-black text-emerald-900 tabular-nums">
                <Coins className="h-6 w-6 text-emerald-600" /> +{sessionCoinsEarned + 20}
              </p>
            </div>
          </div>

          {nextUnlockModule && (
            <div className="mt-4 rounded-2xl border-2 border-sky-300 bg-sky-50 p-4 text-sm font-bold text-sky-950">
              Nova fase liberada: <strong>{nextUnlockModule.label}</strong> com{' '}
              {TORAJO_CAST[nextUnlockModule.hostCharacter].name}!
            </div>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => {
                audioEngine.stop();
                onGoToNextPattern(sequentialNextModule.id);
              }}
              className="flex min-h-[68px] w-full flex-col items-center justify-center gap-0.5 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3 text-white shadow-sm transition-all hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2"
            >
              <span className="flex items-center gap-2 text-xl font-black">
                Próxima fase <Play className="h-5 w-5 fill-current" />
              </span>
              <span className="text-xs font-bold text-emerald-50">
                {sequentialNextModule.label} · Guia: {TORAJO_CAST[sequentialNextModule.hostCharacter].name}
              </span>
            </button>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  audioEngine.speakWithCharacterVoice({
                    characterId: patternModule.hostCharacter,
                    text: 'Toque aqui para continuar.',
                    context: 'instruction',
                    voiceConfig: { interrupt: true },
                  })
                }
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-sky-200 border-b-4 bg-sky-50 px-4 py-2 text-sm font-extrabold text-sky-900 hover:bg-sky-100 active:translate-y-0.5 active:border-b-2"
              >
                <Volume2 className="h-4 w-4" /> Ouvir aviso de continuar
              </button>

              <button
                type="button"
                onClick={() => {
                  audioEngine.stop();
                  onGoToAlbum();
                }}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-slate-200 border-b-4 bg-slate-50 px-4 py-2 text-sm font-extrabold text-slate-700 hover:bg-slate-100 active:translate-y-0.5 active:border-b-2"
              >
                <Trophy className="h-4 w-4 text-amber-500" /> Ver álbum de conquistas
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
