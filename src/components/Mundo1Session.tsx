import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Home, Play, RotateCcw, Star, Volume2 } from 'lucide-react';
import { TORAJO_CAST } from '../data/assets.ts';
import { WORD_ILLUSTRATION_FILES } from '../data/wordIllustrations.ts';
import { ETAPA1_INSTRUCTIONS } from '../data/etapa1.ts';
import {
  MINIGAMES,
  MUNDO1_FIGURES,
  MUNDO1_INSTRUCTIONS,
  MUNDO1_STOPS,
  MUNDO1_STORY,
  figureAudioKey,
  type MinigameId,
  type Mundo1Figure,
} from '../data/mundo1.ts';
import { audioEngine } from '../engine/audioEngine.ts';
import {
  buildPhraseAudioKey,
  hasCustomSyllableWav,
  listCustomAudioKeys,
  subscribeCustomAudioChanges,
} from '../engine/customAudioStore.ts';
import { soundFx } from '../engine/soundFx.ts';
import type {
  ErrorProfile,
  HintLevel,
  TorajoCharacterId,
} from '../types/pedagogy.ts';
import { OfficialCharacterAvatar } from './CharacterCompanion.tsx';
import type { SessionSummaryPayload } from './SessionRunner.tsx';

/**
 * Mundo 1 (Torajo): vogais e encontros em 3 minijogos —
 * Estoura bolhas, Ponte e Alimente o personagem.
 * Cada parada usa os 3, nunca na mesma ordem duas vezes seguidas.
 * Só aparece atividade com som já gravado pela família.
 */

/** Figura Fluent Emoji 3D (WebP) com reserva para o emoji atual. */
const FigureArt: React.FC<{ figureId: string; emoji: string; className: string }> = ({
  figureId,
  emoji,
  className,
}) => {
  const [failed, setFailed] = useState(false);
  const src = WORD_ILLUSTRATION_FILES[figureId];
  if (!src || failed) {
    return (
      <span className={className} aria-hidden>
        {emoji}
      </span>
    );
  }
  return (
    <img
      src={src}
      alt=""
      aria-hidden
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
      className={`${className} object-contain`}
    />
  );
};

interface Item {
  id: string;
  label: string;
  emoji?: string;
  sound?: string;
  figure?: Mundo1Figure;
}

type Step =
  | { game: 'bolhas'; target: Item; options: Item[] }
  | { game: 'ponte'; pair: string }
  | { game: 'alimente'; target: Item; options: Item[] }
  | { game: 'historinha'; sceneId: string; text: string; emoji: string };

interface Props {
  stopIndex: number;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  lastMinigameOrder: string[];
  minigameDemosSeen: string[];
  recentSessionItems: string[][];
  errorItems: string[];
  onRecordAttempt: (
    patternId: 'VOGAIS',
    success: boolean,
    hintLevel: HintLevel,
    errorType?: ErrorProfile,
  ) => void;
  onSessionAchieved: (summary: SessionSummaryPayload) => void;
  onDemoSeen: (game: MinigameId) => void;
  onReplay: () => void;
  onPauseExit: () => void;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function permutations(items: MinigameId[]): MinigameId[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest]),
  );
}

const instructionFor = (game: Step['game']) =>
  MUNDO1_INSTRUCTIONS.find((i) => i.id === `instrucao-${game}`) ??
  ETAPA1_INSTRUCTIONS.find((i) => i.id === 'instrucao-encontrar')!;

export const Mundo1Session: React.FC<Props> = ({
  stopIndex,
  customAssets,
  lastMinigameOrder,
  minigameDemosSeen,
  recentSessionItems,
  errorItems,
  onRecordAttempt,
  onSessionAchieved,
  onDemoSeen,
  onReplay,
  onPauseExit,
}) => {
  const stop = MUNDO1_STOPS[Math.min(7, Math.max(0, stopIndex))];
  const [keys, setKeys] = useState<Set<string> | null>(null);
  const [started, setStarted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [errorsOnStep, setErrorsOnStep] = useState(0);
  const [showDemo, setShowDemo] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [done, setDone] = useState(false);
  const [joined, setJoined] = useState<string[]>([]);
  const [popped, setPopped] = useState<string | null>(null);
  const [handGame, setHandGame] = useState<MinigameId | null>(null);
  const statsRef = useRef({ independent: 0, total: 0 });
  const errorIdsRef = useRef<Set<string>>(new Set());
  const startedAtRef = useRef(Date.now());
  const savedRef = useRef(false);
  const celebrateTimer = useRef<number | null>(null);
  const demosShownRef = useRef<Set<string>>(new Set(minigameDemosSeen));
  const dragRef = useRef<{ id: string; x: number; y: number } | null>(null);
  const targetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const refresh = () => listCustomAudioKeys().then((k) => setKeys(new Set(k)));
    refresh();
    return subscribeCustomAudioChanges(refresh);
  }, []);

  const { steps, order } = useMemo<{ steps: Step[]; order: MinigameId[] }>(() => {
    if (!keys) return { steps: [], order: [] };
    const hasSyl = (s: string) => hasCustomSyllableWav(keys, s);
    const soundItem = (s: string): Item => ({ id: `som:${s}`, label: s, sound: s });
    const figureItem = (f: Mundo1Figure): Item => ({
      id: `figura:${f.id}`,
      label: f.name,
      emoji: f.emoji,
      figure: f,
    });

    const focusSounds = stop.sounds.filter(hasSyl).map(soundItem);
    const reviewSounds = stop.reviewSounds.filter(hasSyl).map(soundItem);
    const figures = MUNDO1_FIGURES.filter(
      (f) => stop.figureInitials.includes(f.initial) && keys.has(figureAudioKey(f.id)),
    ).map(figureItem);
    const bridgePairs = stop.bridgePairs.filter(
      (p) => hasSyl(p) && hasSyl(p[0]) && hasSyl(p[1]),
    );

    // Banco de alvos: erros voltam primeiro; itens das 3 últimas sessões
    // são evitados sempre que houver outras opções.
    const recent = new Set(recentSessionItems.flat());
    const bank = [...focusSounds, ...figures];
    const prioritized = shuffle(bank).sort((a, b) => {
      const score = (item: Item) =>
        (errorItems.includes(item.id) ? 0 : 2) + (recent.has(item.id) ? 1 : 0);
      return score(a) - score(b);
    });
    const optionPool = [...focusSounds, ...reviewSounds, ...figures];

    const pickTargets = (count: number, offset: number): Item[] => {
      if (prioritized.length === 0) return [];
      return Array.from(
        { length: count },
        (_, i) => prioritized[(offset + i) % prioritized.length],
      );
    };
    const optionsFor = (target: Item): Item[] => {
      const sameKind = optionPool.filter(
        (o) => o.id !== target.id && Boolean(o.figure) === Boolean(target.figure),
      );
      const others = shuffle(sameKind.length >= 2 ? sameKind : optionPool.filter((o) => o.id !== target.id));
      return shuffle([target, ...others.slice(0, 2)]);
    };

    // Ordem dos 3 minijogos: sorteada, nunca igual à da sessão anterior.
    const lastKey = lastMinigameOrder.join(',');
    const orders = permutations(MINIGAMES).filter((o) => o.join(',') !== lastKey);
    const gameOrder = shuffle(orders)[0] ?? MINIGAMES;

    const rounds: Record<MinigameId, Step[]> = { bolhas: [], ponte: [], alimente: [] };
    pickTargets(2, 0).forEach((target) => {
      const options = optionsFor(target);
      if (options.length >= 2) rounds.bolhas.push({ game: 'bolhas', target, options });
    });
    pickTargets(2, 2).forEach((target) => {
      const options = optionsFor(target);
      if (options.length >= 2) rounds.alimente.push({ game: 'alimente', target, options });
    });
    shuffle(bridgePairs)
      .slice(0, 2)
      .forEach((pair) => rounds.ponte.push({ game: 'ponte', pair }));
    // Sem encontro gravado, a Ponte não aparece: entram rodadas extras
    // dos outros jogos com o mesmo conteúdo.
    if (rounds.ponte.length === 0) {
      pickTargets(1, 4).forEach((target) => {
        const options = optionsFor(target);
        if (options.length >= 2) rounds.bolhas.push({ game: 'bolhas', target, options });
      });
      pickTargets(1, 5).forEach((target) => {
        const options = optionsFor(target);
        if (options.length >= 2) rounds.alimente.push({ game: 'alimente', target, options });
      });
    }

    const playedOrder = gameOrder.filter((g) => rounds[g].length > 0);
    const gameSteps = playedOrder.flatMap((g) => rounds[g]);

    if (stop.kind === 'historinha') {
      const scenes = MUNDO1_STORY.filter((s) => keys.has(buildPhraseAudioKey(s.id))).map(
        (s): Step => ({ game: 'historinha', sceneId: s.id, text: s.text, emoji: s.emoji }),
      );
      const mixed: Step[] = [];
      gameSteps.forEach((s, i) => {
        if (scenes[i]) mixed.push(scenes[i]);
        mixed.push(s);
      });
      scenes.slice(gameSteps.length).forEach((s) => mixed.push(s));
      return { steps: mixed, order: playedOrder };
    }
    return { steps: gameSteps, order: playedOrder };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys, stopIndex]);

  const step = steps[stepIndex];
  const sessionItemIds = useMemo(
    () =>
      Array.from(
        new Set(
          steps.flatMap((s) =>
            s.game === 'ponte' ? [`som:${s.pair}`] : s.game === 'historinha' ? [] : [s.target.id],
          ),
        ),
      ),
    [steps],
  );

  const playItem = (item: Item) => {
    if (item.figure) {
      void audioEngine.playWord(item.figure.name, {
        wordId: `figura-${item.figure.id}`,
        characterId: 'torajo',
        interrupt: true,
      });
    } else if (item.sound) {
      void audioEngine.playSyllable(item.sound, { characterId: 'torajo', interrupt: true });
    }
  };

  const speakInstruction = (s: Step) => {
    const inst = instructionFor(s.game);
    void audioEngine.playRecordedPhrase(inst.id, inst.text);
  };

  useEffect(() => {
    if (!started || !step || done) return;
    setErrorsOnStep(0);
    setShowDemo(false);
    setJoined([]);
    setPopped(null);
    speakInstruction(step);
    // Mãozinha de demonstração na primeira vez de cada minijogo.
    if (step.game !== 'historinha' && !demosShownRef.current.has(step.game)) {
      demosShownRef.current.add(step.game);
      setHandGame(step.game);
      onDemoSeen(step.game);
      const t = window.setTimeout(() => setHandGame(null), 2800);
      return () => window.clearTimeout(t);
    }
    const t = window.setTimeout(() => {
      if (step.game === 'bolhas' || step.game === 'alimente') playItem(step.target);
      if (step.game === 'historinha') void audioEngine.playRecordedPhrase(step.sceneId, step.text);
    }, 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, stepIndex, done]);

  const advance = () => {
    setCelebrating(false);
    if (stepIndex + 1 < steps.length) {
      setStepIndex(stepIndex + 1);
      return;
    }
    setDone(true);
    const ratio = statsRef.current.total
      ? statsRef.current.independent / statsRef.current.total
      : 1;
    const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
    if (!savedRef.current) {
      savedRef.current = true;
      onSessionAchieved({
        patternId: 'VOGAIS',
        worldId: 'universo-torajo',
        durationSeconds: Math.max(30, Math.round((Date.now() - startedAtRef.current) / 1000)),
        wordsCompleted: [],
        starsEarned: stars,
        coinsEarned: 20,
        independentRatio: ratio,
        stopIndex,
        minigameOrder: order,
        sessionItemIds,
        errorItemIds: Array.from(errorIdsRef.current),
      });
    }
    const end = ETAPA1_INSTRUCTIONS.find((i) => i.id === 'feedback-fim')!;
    void audioEngine.playRecordedPhrase(end.id, end.text);
  };

  const finishStep = (independent: boolean) => {
    statsRef.current.total += 1;
    if (independent) statsRef.current.independent += 1;
    setCelebrating(true);
    soundFx.playSuccessChime();
    const fb = ETAPA1_INSTRUCTIONS.find((i) => i.id === 'feedback-acerto')!;
    void audioEngine.playRecordedPhrase(fb.id, fb.text);
    celebrateTimer.current = window.setTimeout(advance, 1500);
  };

  const skipCelebration = () => {
    if (celebrateTimer.current) window.clearTimeout(celebrateTimer.current);
    advance();
  };

  const registerError = (itemId: string, chosen: () => void, expected: () => void) => {
    const next = errorsOnStep + 1;
    setErrorsOnStep(next);
    errorIdsRef.current.add(itemId);
    onRecordAttempt('VOGAIS', false, next >= 2 ? 3 : 1, 'B');
    soundFx.playGentleTryAgain();
    chosen();
    window.setTimeout(expected, 1100);
    if (next >= 2) {
      window.setTimeout(() => {
        setShowDemo(true);
        const fb = ETAPA1_INSTRUCTIONS.find((i) => i.id === 'feedback-mostrar')!;
        void audioEngine.playRecordedPhrase(fb.id, fb.text);
      }, 2200);
    }
  };

  const choose = (item: Item, target: Item) => {
    if (celebrating) return;
    playItem(item);
    if (item.id === target.id) {
      onRecordAttempt('VOGAIS', true, errorsOnStep === 0 ? 0 : 2);
      window.setTimeout(() => finishStep(errorsOnStep === 0), 650);
    } else {
      registerError(item.id, () => undefined, () => playItem(target));
    }
  };

  if (!keys) return <div className="flex h-full items-center justify-center text-6xl">🌱</div>;

  if (!started) {
    const ready = steps.length >= 3;
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 p-6 text-center">
        <OfficialCharacterAvatar character={TORAJO_CAST.torajo} sizeClass="h-44 w-44" customAssets={customAssets} />
        <button
          type="button"
          onClick={() => {
            setStarted(true);
            startedAtRef.current = Date.now();
            if (!ready) {
              const help = ETAPA1_INSTRUCTIONS.find((i) => i.id === 'ajuda-adulto')!;
              void audioEngine.playRecordedPhrase(help.id, help.text);
            }
          }}
          className="flex min-h-[88px] w-full max-w-sm items-center justify-center gap-3 rounded-3xl border-b-8 border-emerald-700 bg-emerald-500 px-8 text-3xl font-black text-white transition-transform duration-200 active:translate-y-1 motion-reduce:transition-none"
        >
          <Play className="h-10 w-10 fill-current" /> JOGAR
        </button>
        <button type="button" onClick={onPauseExit} aria-label="Voltar" className="flex min-h-[64px] min-w-[64px] items-center justify-center rounded-2xl border-2 border-slate-200 bg-white">
          <Home className="h-8 w-8 text-slate-600" />
        </button>
      </div>
    );
  }

  if (steps.length < 3) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 p-6 text-center">
        <OfficialCharacterAvatar character={TORAJO_CAST.torajo} sizeClass="h-44 w-44" customAssets={customAssets} />
        <p className="text-2xl font-black text-slate-800">Peça ajuda para um adulto</p>
        <button type="button" onClick={onPauseExit} aria-label="Voltar" className="flex min-h-[72px] min-w-[72px] items-center justify-center rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 text-white">
          <Home className="h-9 w-9" />
        </button>
      </div>
    );
  }

  if (done) {
    const ratio = statsRef.current.total
      ? statsRef.current.independent / statsRef.current.total
      : 1;
    const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 p-6 text-center">
        <OfficialCharacterAvatar character={TORAJO_CAST.torajo} sizeClass="h-40 w-40" customAssets={customAssets} />
        <div className="flex gap-2" aria-label={`${stars} estrelas`}>
          {[1, 2, 3].map((n) => (
            <Star key={n} className={`h-14 w-14 ${n <= stars ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`} />
          ))}
        </div>
        {ratio < 0.8 && (
          <button
            type="button"
            onClick={onReplay}
            aria-label="Brincar de novo com outro jogo"
            className="flex min-h-[80px] w-full max-w-sm items-center justify-center gap-3 rounded-3xl border-b-8 border-sky-700 bg-sky-500 px-8 text-2xl font-black text-white transition-transform duration-200 active:translate-y-1 motion-reduce:transition-none"
          >
            <RotateCcw className="h-9 w-9" /> DE NOVO
          </button>
        )}
        <button type="button" onClick={onPauseExit} className="flex min-h-[80px] w-full max-w-sm items-center justify-center gap-3 rounded-3xl border-b-8 border-emerald-700 bg-emerald-500 px-8 text-2xl font-black text-white transition-transform duration-200 active:translate-y-1 motion-reduce:transition-none">
          <Home className="h-8 w-8" /> VOLTAR
        </button>
      </div>
    );
  }

  const pieceContent = (item: Item) =>
    item.figure ? (
      <FigureArt figureId={item.figure.id} emoji={item.emoji ?? ''} className="h-24 w-24 text-6xl" />
    ) : (
      <span className="text-6xl font-black">{item.label}</span>
    );

  return (
    <div className="relative flex h-full flex-col overflow-hidden p-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onPauseExit} aria-label="Sair" className="flex min-h-[64px] min-w-[64px] items-center justify-center rounded-2xl border-2 border-slate-200 bg-white">
          <Home className="h-8 w-8 text-slate-600" />
        </button>
        <div className="flex gap-1.5" aria-hidden>
          {steps.map((_, i) => (
            <span key={i} className={`h-3.5 w-3.5 rounded-full ${i <= stepIndex ? 'bg-emerald-500' : 'bg-slate-200'}`} />
          ))}
        </div>
        <button type="button" onClick={() => speakInstruction(step)} aria-label="Ouvir a instrução de novo" className="flex min-h-[64px] min-w-[64px] items-center justify-center rounded-2xl border-b-4 border-sky-700 bg-sky-500 text-white">
          <Volume2 className="h-8 w-8" />
        </button>
      </div>

      {handGame && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center" aria-hidden>
          <span className="animate-hand-demo text-7xl">👆</span>
        </div>
      )}

      {celebrating ? (
        <button
          type="button"
          onClick={skipCelebration}
          aria-label="Continuar"
          className="flex flex-1 flex-col items-center justify-center gap-4"
        >
          <span className="animate-celebrate-pop text-8xl" aria-hidden>⭐🎉⭐</span>
          <OfficialCharacterAvatar character={TORAJO_CAST.torajo} sizeClass="h-32 w-32" customAssets={customAssets} />
        </button>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6">
          {step.game === 'bolhas' && (
            <>
              <button
                type="button"
                onClick={() => playItem(step.target)}
                aria-label="Ouvir o som de novo"
                className="flex min-h-[88px] min-w-[88px] items-center justify-center rounded-full border-b-8 border-sky-700 bg-sky-500 text-white"
              >
                <Volume2 className="h-11 w-11" />
              </button>
              <div className="flex flex-wrap items-end justify-center gap-4">
                {step.options.map((opt, i) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (opt.id === step.target.id) setPopped(opt.id);
                      choose(opt, step.target);
                    }}
                    aria-label={opt.figure ? opt.label : `Bolha ${opt.label}`}
                    className={`flex min-h-[128px] min-w-[128px] items-center justify-center rounded-full border-4 border-b-8 px-4 shadow-sm transition-transform duration-200 motion-reduce:transition-none ${
                      popped === opt.id ? 'scale-125 opacity-40' : 'animate-float-slow'
                    } ${
                      showDemo && opt.id === step.target.id
                        ? 'border-emerald-500 bg-emerald-100 text-emerald-950'
                        : 'border-sky-300 bg-sky-100/80 text-sky-950'
                    }`}
                    style={{ animationDelay: `${i * 0.4}s` }}
                  >
                    {pieceContent(opt)}
                  </button>
                ))}
              </div>
            </>
          )}

          {step.game === 'ponte' && (
            <>
              <div className="text-6xl" aria-hidden>🌉</div>
              <div
                ref={targetRef}
                className="flex min-h-[132px] w-full max-w-sm items-center justify-center gap-2 rounded-[2rem] border-4 border-dashed border-emerald-300 bg-white px-6"
              >
                {joined.length === 0 && <span className="text-6xl font-black text-slate-300">? + ?</span>}
                {joined.map((p) => (
                  <span key={p} className="rounded-2xl border-4 border-emerald-300 bg-emerald-50 px-6 py-2 text-6xl font-black text-emerald-950">{p}</span>
                ))}
                {joined.length === 2 && (
                  <span className="text-5xl font-black text-emerald-600">= {step.pair}</span>
                )}
              </div>
              <div className="flex gap-4">
                {[step.pair[0], step.pair[1]].map((piece) => (
                  <button
                    key={piece}
                    type="button"
                    disabled={joined.includes(piece)}
                    onPointerDown={(e) => {
                      dragRef.current = { id: piece, x: e.clientX, y: e.clientY };
                    }}
                    onPointerUp={(e) => {
                      const drag = dragRef.current;
                      dragRef.current = null;
                      const rect = targetRef.current?.getBoundingClientRect();
                      const dropped =
                        rect &&
                        e.clientX >= rect.left &&
                        e.clientX <= rect.right &&
                        e.clientY >= rect.top &&
                        e.clientY <= rect.bottom;
                      const tapped =
                        drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 12;
                      if (!dropped && !tapped) return;
                      const expected = [step.pair[0], step.pair[1]][joined.length];
                      void audioEngine.playSyllable(piece, { characterId: 'torajo', interrupt: true });
                      if (piece === expected) {
                        const next = [...joined, piece];
                        setJoined(next);
                        if (next.length === 2) {
                          window.setTimeout(
                            () => void audioEngine.playSyllable(step.pair, { characterId: 'torajo' }),
                            700,
                          );
                          onRecordAttempt('VOGAIS', true, errorsOnStep === 0 ? 0 : 2);
                          window.setTimeout(() => finishStep(errorsOnStep === 0), 1500);
                        }
                      } else {
                        registerError(
                          `som:${step.pair}`,
                          () => undefined,
                          () =>
                            void audioEngine.playSyllable(expected, { characterId: 'torajo' }),
                        );
                      }
                    }}
                    className={`flex min-h-[112px] min-w-[112px] touch-none items-center justify-center rounded-[2rem] border-4 border-b-8 text-6xl font-black disabled:opacity-30 ${
                      showDemo && piece === [step.pair[0], step.pair[1]][joined.length]
                        ? 'border-emerald-500 bg-emerald-100 text-emerald-950'
                        : 'border-amber-300 bg-amber-50 text-amber-950'
                    }`}
                  >
                    {piece}
                  </button>
                ))}
              </div>
              {showDemo && (
                <p className="text-4xl font-black text-emerald-700">
                  {step.pair[0]} + {step.pair[1]} = {step.pair}
                </p>
              )}
            </>
          )}

          {step.game === 'alimente' && (
            <>
              <div ref={targetRef} className="relative flex flex-col items-center">
                <OfficialCharacterAvatar character={TORAJO_CAST.torajo} sizeClass="h-40 w-40" customAssets={customAssets} />
                <button
                  type="button"
                  onClick={() => playItem(step.target)}
                  aria-label="Ouvir o que o Torajo quer"
                  className="absolute -right-16 top-0 flex min-h-[72px] min-w-[72px] items-center justify-center rounded-full border-b-8 border-sky-700 bg-sky-500 text-white"
                >
                  <Volume2 className="h-9 w-9" />
                </button>
                <span className="text-4xl" aria-hidden>🍽️</span>
              </div>
              <div className="flex flex-wrap justify-center gap-4">
                {step.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-label={opt.figure ? opt.label : `Peça ${opt.label}`}
                    onPointerDown={(e) => {
                      dragRef.current = { id: opt.id, x: e.clientX, y: e.clientY };
                    }}
                    onPointerUp={(e) => {
                      const drag = dragRef.current;
                      dragRef.current = null;
                      const rect = targetRef.current?.getBoundingClientRect();
                      const dropped =
                        rect &&
                        e.clientX >= rect.left - 24 &&
                        e.clientX <= rect.right + 24 &&
                        e.clientY >= rect.top - 24 &&
                        e.clientY <= rect.bottom + 24;
                      const tapped =
                        drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 12;
                      if (dropped || tapped) choose(opt, step.target);
                    }}
                    className={`flex min-h-[112px] min-w-[112px] touch-none items-center justify-center rounded-[2rem] border-4 border-b-8 px-4 transition-transform duration-200 active:scale-95 motion-reduce:transition-none ${
                      showDemo && opt.id === step.target.id
                        ? 'border-emerald-500 bg-emerald-100 text-emerald-950'
                        : 'border-amber-300 bg-amber-50 text-amber-950'
                    }`}
                  >
                    {pieceContent(opt)}
                  </button>
                ))}
              </div>
            </>
          )}

          {step.game === 'historinha' && (
            <>
              <FigureArt
                figureId={
                  step.sceneId === 'historinha-1'
                    ? 'abelha'
                    : step.sceneId === 'historinha-2'
                      ? 'uva'
                      : 'ovo'
                }
                emoji={step.emoji}
                className="h-44 w-44 text-[7rem] leading-none"
              />
              <button
                type="button"
                onClick={() => void audioEngine.playRecordedPhrase(step.sceneId, step.text)}
                className="flex min-h-[96px] w-full max-w-sm items-center justify-center gap-3 rounded-[2rem] border-4 border-b-8 border-amber-300 bg-amber-50 px-6 text-center text-4xl font-black text-amber-950"
              >
                <Volume2 className="h-10 w-10 shrink-0" /> {step.text}
              </button>
              <button
                type="button"
                onClick={() => finishStep(true)}
                aria-label="Continuar a historinha"
                className="flex min-h-[80px] w-full max-w-sm items-center justify-center rounded-3xl border-b-8 border-emerald-700 bg-emerald-500 text-3xl font-black text-white transition-transform duration-200 active:translate-y-1 motion-reduce:transition-none"
              >
                <Play className="h-9 w-9 fill-current" />
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
