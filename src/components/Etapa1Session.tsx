import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Home, Play, Star, Volume2 } from 'lucide-react';
import {
  ETAPA1_DIPHTHONGS,
  ETAPA1_FAMILIES,
  ETAPA1_INSTRUCTIONS,
  ETAPA1_PHRASES,
  ETAPA1_VOWELS,
  ETAPA1_WORDS,
  type Etapa1Word,
} from '../data/etapa1.ts';
import { audioEngine } from '../engine/audioEngine.ts';
import {
  buildPhraseAudioKey,
  buildSyllableAudioKey,
  buildSyllableRefAudioKey,
  buildWordAudioKey,
  hasCustomSyllableWav,
  listCustomAudioKeys,
  subscribeCustomAudioChanges,
} from '../engine/customAudioStore.ts';
import { soundFx } from '../engine/soundFx.ts';
import type { ErrorProfile, HintLevel, SyllablePatternId, TorajoCharacterId, WorldId } from '../types/pedagogy.ts';
import type { SessionSummaryPayload } from './SessionRunner.tsx';

interface Props {
  patternId: SyllablePatternId;
  worldId: WorldId;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  onRecordAttempt: (
    patternId: SyllablePatternId,
    success: boolean,
    hintLevel: HintLevel,
    errorType?: ErrorProfile,
    unlockedWord?: { wordId: string; readWithoutImage: boolean },
  ) => void;
  onSessionAchieved: (summary: SessionSummaryPayload) => void;
  onPauseExit: () => void;
}

type Step =
  | { kind: 'ouvir'; syllable: string }
  | { kind: 'juntar'; letter: string; vowel: string; syllable: string }
  | { kind: 'encontrar'; target: string; options: string[] }
  | { kind: 'montar'; word: Etapa1Word; pieces: string[] }
  | { kind: 'frase'; phraseId: string; text: string };

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function shuffleNonIdentity(items: string[]): string[] {
  if (items.length < 2 || new Set(items).size < 2) return [...items];
  let out = shuffle(items);
  let guard = 0;
  while (out.every((v, i) => v === items[i]) && guard++ < 20) out = shuffle(items);
  if (out.every((v, i) => v === items[i])) [out[0], out[1]] = [out[1], out[0]];
  return out;
}

function instructionFor(step: Step): { id: string; text: string } {
  const map: Record<Step['kind'], string> = {
    ouvir: 'instrucao-ouvir',
    juntar: 'instrucao-juntar',
    encontrar: 'instrucao-encontrar',
    montar: 'instrucao-montar',
    frase: 'instrucao-frase',
  };
  return ETAPA1_INSTRUCTIONS.find((i) => i.id === map[step.kind])!;
}

export const Etapa1Session: React.FC<Props> = ({ patternId, worldId, onRecordAttempt, onSessionAchieved, onPauseExit }) => {
  const [keys, setKeys] = useState<Set<string> | null>(null);
  const [started, setStarted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [errorsOnStep, setErrorsOnStep] = useState(0);
  const [showDemo, setShowDemo] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [done, setDone] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [joined, setJoined] = useState<string[]>([]);
  const statsRef = useRef({ independent: 0, total: 0, words: [] as string[] });
  const startedAtRef = useRef(Date.now());
  const savedRef = useRef(false);
  const dragRef = useRef<{ piece: string; x: number; y: number } | null>(null);
  const targetRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const refresh = () => listCustomAudioKeys().then((k) => setKeys(new Set(k)));
    refresh();
    return subscribeCustomAudioChanges(refresh);
  }, []);

  const steps = useMemo<Step[]>(() => {
    if (!keys) return [];
    const hasSyl = (s: string) => hasCustomSyllableWav(keys, s);
    const out: Step[] = [];
    if (patternId === 'VOGAIS') {
      const sounds = [...ETAPA1_VOWELS, ...ETAPA1_DIPHTHONGS].filter(hasSyl);
      shuffle(sounds).slice(0, 3).forEach((s) => out.push({ kind: 'ouvir', syllable: s }));
      const pool = shuffle(sounds);
      if (pool.length >= 2) {
        out.push({ kind: 'encontrar', target: pool[0], options: shuffle(pool.slice(0, Math.min(3, pool.length))) });
      }
    } else {
      const families = ETAPA1_FAMILIES.map((f) => ({ ...f, syllables: f.syllables.filter(hasSyl) })).filter((f) => f.syllables.length > 0);
      const allSyl = families.flatMap((f) => f.syllables);
      shuffle(allSyl).slice(0, 2).forEach((s) => out.push({ kind: 'ouvir', syllable: s }));
      const joinable = families.filter((f) => hasSyl(f.letter));
      shuffle(joinable).slice(0, 2).forEach((f) => {
        const syl = shuffle(f.syllables)[0];
        out.push({ kind: 'juntar', letter: f.letter, vowel: syl.slice(1), syllable: syl });
      });
      const pool = shuffle(allSyl);
      if (pool.length >= 2) {
        out.push({ kind: 'encontrar', target: pool[0], options: shuffle(pool.slice(0, Math.min(3, pool.length))) });
      }
    }
    const words = ETAPA1_WORDS.filter((w) =>
      w.syllables.every((s, i) => hasCustomSyllableWav(keys, s, w.id, i)),
    );
    shuffle(words).slice(0, patternId === 'VOGAIS' ? 2 : 4).forEach((w) => {
      out.push({ kind: 'montar', word: w, pieces: shuffleNonIdentity(w.syllables) });
    });
    const phrases = ETAPA1_PHRASES.filter((f) => keys.has(buildPhraseAudioKey(f.id)));
    if (phrases.length > 0 && out.length > 0) {
      const f = shuffle(phrases)[0];
      out.push({ kind: 'frase', phraseId: f.id, text: f.text });
    }
    return out;
  }, [keys, patternId]);

  const step = steps[stepIndex];

  const speakInstruction = (s: Step) => {
    const inst = instructionFor(s);
    void audioEngine.playRecordedPhrase(inst.id, inst.text);
  };

  useEffect(() => {
    if (!started || !step || done) return;
    setErrorsOnStep(0);
    setShowDemo(false);
    setPicked([]);
    setJoined([]);
    speakInstruction(step);
    if (step.kind === 'ouvir') {
      const t = window.setTimeout(() => void audioEngine.playSyllable(step.syllable, { characterId: 'torajo' }), 900);
      return () => window.clearTimeout(t);
    }
    if (step.kind === 'encontrar') {
      const t = window.setTimeout(() => void audioEngine.playSyllable(step.target, { characterId: 'torajo' }), 900);
      return () => window.clearTimeout(t);
    }
    if (step.kind === 'frase') {
      const t = window.setTimeout(() => void audioEngine.playRecordedPhrase(step.phraseId, step.text), 900);
      return () => window.clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, stepIndex, done]);

  const finishStep = (independent: boolean, wordId?: string) => {
    statsRef.current.total += 1;
    if (independent) statsRef.current.independent += 1;
    if (wordId && !statsRef.current.words.includes(wordId)) statsRef.current.words.push(wordId);
    setCelebrating(true);
    soundFx.playSuccessChime();
    const fb = ETAPA1_INSTRUCTIONS.find((i) => i.id === 'feedback-acerto')!;
    void audioEngine.playRecordedPhrase(fb.id, fb.text);
    window.setTimeout(() => {
      setCelebrating(false);
      if (stepIndex + 1 < steps.length) {
        setStepIndex(stepIndex + 1);
      } else {
        setDone(true);
        const ratio = statsRef.current.total ? statsRef.current.independent / statsRef.current.total : 1;
        const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
        if (!savedRef.current) {
          savedRef.current = true;
          onSessionAchieved({
            patternId,
            worldId,
            durationSeconds: Math.max(30, Math.round((Date.now() - startedAtRef.current) / 1000)),
            wordsCompleted: statsRef.current.words,
            starsEarned: stars,
            coinsEarned: 20,
            independentRatio: ratio,
          });
        }
        const end = ETAPA1_INSTRUCTIONS.find((i) => i.id === 'feedback-fim')!;
        void audioEngine.playRecordedPhrase(end.id, end.text);
      }
    }, 1600);
  };

  const registerError = (chosenSound: () => void, expectedSound: () => void) => {
    const next = errorsOnStep + 1;
    setErrorsOnStep(next);
    onRecordAttempt(patternId, false, next >= 2 ? 3 : 1, 'B');
    soundFx.playGentleTryAgain();
    chosenSound();
    window.setTimeout(expectedSound, 1100);
    if (next >= 2) {
      window.setTimeout(() => {
        setShowDemo(true);
        const fb = ETAPA1_INSTRUCTIONS.find((i) => i.id === 'feedback-mostrar')!;
        void audioEngine.playRecordedPhrase(fb.id, fb.text);
      }, 2200);
    }
  };

  if (!keys) return <div className="p-8 text-center text-6xl">🌱</div>;

  if (!started) {
    const ready = steps.length >= 2;
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 p-6 text-center">
        <div className="text-8xl" aria-hidden>🦜</div>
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
          className="flex min-h-[88px] w-full max-w-sm items-center justify-center gap-3 rounded-3xl border-b-8 border-emerald-700 bg-emerald-500 px-8 text-3xl font-black text-white active:translate-y-1"
        >
          <Play className="h-10 w-10 fill-current" /> JOGAR
        </button>
        <button type="button" onClick={onPauseExit} aria-label="Voltar" className="flex min-h-[64px] min-w-[64px] items-center justify-center rounded-2xl border-2 border-slate-200 bg-white">
          <Home className="h-8 w-8 text-slate-600" />
        </button>
      </div>
    );
  }

  if (steps.length < 2) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 p-6 text-center">
        <div className="text-8xl" aria-hidden>🦜</div>
        <p className="text-2xl font-black text-slate-800">Peça ajuda para um adulto</p>
        <button type="button" onClick={onPauseExit} aria-label="Voltar" className="flex min-h-[72px] min-w-[72px] items-center justify-center rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 text-white">
          <Home className="h-9 w-9" />
        </button>
      </div>
    );
  }

  if (done) {
    const ratio = statsRef.current.total ? statsRef.current.independent / statsRef.current.total : 1;
    const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1;
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 p-6 text-center">
        <div className="text-8xl" aria-hidden>🎉</div>
        <div className="flex gap-2" aria-label={`${stars} estrelas`}>
          {[1, 2, 3].map((n) => (
            <Star key={n} className={`h-14 w-14 ${n <= stars ? 'fill-amber-400 text-amber-500' : 'text-slate-300'}`} />
          ))}
        </div>
        <button type="button" onClick={onPauseExit} className="flex min-h-[80px] w-full max-w-sm items-center justify-center gap-3 rounded-3xl border-b-8 border-emerald-700 bg-emerald-500 px-8 text-2xl font-black text-white">
          <Home className="h-8 w-8" /> VOLTAR
        </button>
      </div>
    );
  }

  const familyClass = (syl: string) =>
    ETAPA1_FAMILIES.find((f) => syl.startsWith(f.letter))?.softClass ?? 'border-amber-300 bg-amber-50 text-amber-950';

  return (
    <div className="mx-auto max-w-xl space-y-5 p-4">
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

      {celebrating && <div className="text-center text-7xl" aria-hidden>⭐🎉⭐</div>}

      {!celebrating && step.kind === 'ouvir' && (
        <div className="flex flex-col items-center gap-6">
          <button type="button" onClick={() => void audioEngine.playSyllable(step.syllable, { characterId: 'torajo', interrupt: true })}
            className={`flex min-h-[180px] min-w-[180px] items-center justify-center rounded-[2.5rem] border-4 border-b-8 px-10 text-8xl font-black ${familyClass(step.syllable)}`}>
            {step.syllable}
          </button>
          <button type="button" onClick={() => { onRecordAttempt(patternId, true, 0); finishStep(true); }}
            className="flex min-h-[80px] w-full max-w-sm items-center justify-center gap-2 rounded-3xl border-b-8 border-emerald-700 bg-emerald-500 text-2xl font-black text-white">
            <ArrowRight className="h-8 w-8" />
          </button>
        </div>
      )}

      {!celebrating && step.kind === 'juntar' && (
        <div className="flex flex-col items-center gap-6">
          <div ref={targetRef} className="flex min-h-[140px] items-center justify-center gap-2 rounded-[2rem] border-4 border-dashed border-slate-300 bg-white px-8">
            {joined.length === 0 && <span className="text-6xl font-black text-slate-300">? + ?</span>}
            {joined.map((p) => (
              <span key={p} className={`rounded-2xl border-4 px-6 py-3 text-6xl font-black ${familyClass(step.syllable)}`}>{p}</span>
            ))}
            {joined.length === 2 && <span className="text-5xl font-black text-emerald-600">= {step.syllable}</span>}
          </div>
          <div className="flex gap-4">
            {[step.letter, step.vowel].map((piece, idx) => (
              <button key={piece} type="button" disabled={joined.includes(piece)}
                onPointerDown={(e) => { dragRef.current = { piece, x: e.clientX, y: e.clientY }; }}
                onPointerUp={(e) => {
                  const drag = dragRef.current; dragRef.current = null;
                  const rect = targetRef.current?.getBoundingClientRect();
                  const droppedOnTarget = rect && e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
                  const tapped = drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 12;
                  if (!droppedOnTarget && !tapped) return;
                  const expected = [step.letter, step.vowel][joined.length];
                  void audioEngine.playSyllable(piece, { characterId: 'torajo', interrupt: true });
                  if (piece === expected) {
                    const next = [...joined, piece];
                    setJoined(next);
                    if (next.length === 2) {
                      window.setTimeout(() => void audioEngine.playSyllable(step.syllable, { characterId: 'torajo' }), 700);
                      onRecordAttempt(patternId, true, errorsOnStep === 0 ? 0 : 2);
                      window.setTimeout(() => finishStep(errorsOnStep === 0), 1500);
                    }
                  } else {
                    registerError(
                      () => void audioEngine.playSyllable(piece, { characterId: 'torajo' }),
                      () => void audioEngine.playSyllable(expected, { characterId: 'torajo' }),
                    );
                  }
                  void idx;
                }}
                className={`flex min-h-[110px] min-w-[110px] touch-none items-center justify-center rounded-[2rem] border-4 border-b-8 text-6xl font-black disabled:opacity-30 ${familyClass(step.syllable)}`}>
                {piece}
              </button>
            ))}
          </div>
          {showDemo && <p className="text-4xl font-black text-emerald-700">{step.letter} + {step.vowel} = {step.syllable}</p>}
        </div>
      )}

      {!celebrating && step.kind === 'encontrar' && (
        <div className="flex flex-col items-center gap-6">
          <button type="button" onClick={() => void audioEngine.playSyllable(step.target, { characterId: 'torajo', interrupt: true })}
            aria-label="Ouvir o som de novo"
            className="flex min-h-[96px] min-w-[96px] items-center justify-center rounded-full border-b-8 border-sky-700 bg-sky-500 text-white">
            <Volume2 className="h-12 w-12" />
          </button>
          <div className="flex flex-wrap justify-center gap-4">
            {step.options.map((opt) => (
              <button key={opt} type="button"
                onClick={() => {
                  if (opt === step.target) {
                    void audioEngine.playSyllable(opt, { characterId: 'torajo', interrupt: true });
                    onRecordAttempt(patternId, true, errorsOnStep === 0 ? 0 : 2);
                    finishStep(errorsOnStep === 0);
                  } else {
                    registerError(
                      () => void audioEngine.playSyllable(opt, { characterId: 'torajo' }),
                      () => void audioEngine.playSyllable(step.target, { characterId: 'torajo' }),
                    );
                  }
                }}
                className={`flex min-h-[120px] min-w-[120px] items-center justify-center rounded-[2rem] border-4 border-b-8 px-6 text-6xl font-black ${showDemo && opt === step.target ? 'border-emerald-500 bg-emerald-100 text-emerald-950' : familyClass(opt)}`}>
                {opt}
              </button>
            ))}
          </div>
        </div>
      )}

      {!celebrating && step.kind === 'montar' && (
        <div className="flex flex-col items-center gap-6">
          <div className="flex min-h-[120px] items-center justify-center gap-2 rounded-[2rem] border-4 border-dashed border-slate-300 bg-white px-6">
            {picked.length === 0 && <span className="text-6xl" aria-hidden>🧩</span>}
            {picked.map((p, i) => (
              <span key={i} className={`rounded-2xl border-4 px-5 py-2 text-5xl font-black ${familyClass(p)}`}>{p}</span>
            ))}
            {picked.length === step.word.syllables.length && <span className="text-7xl" aria-hidden>{step.word.drawing}</span>}
          </div>
          <div className="flex flex-wrap justify-center gap-4">
            {step.pieces.map((piece, idx) => {
              const usedCount = picked.filter((p) => p === piece).length;
              const totalCount = step.pieces.filter((p) => p === piece).length;
              const occurrence = step.pieces.slice(0, idx + 1).filter((p) => p === piece).length;
              const used = occurrence <= usedCount && usedCount >= totalCount ? true : occurrence <= usedCount;
              return (
                <button key={`${piece}-${idx}`} type="button" disabled={used}
                  onClick={() => {
                    const expected = step.word.syllables[picked.length];
                    const sylIdx = step.word.syllables.indexOf(piece);
                    void audioEngine.playSyllable(piece, { characterId: 'torajo', wordId: step.word.id, syllableIndex: sylIdx, interrupt: true });
                    if (piece === expected) {
                      const next = [...picked, piece];
                      setPicked(next);
                      if (next.length === step.word.syllables.length) {
                        window.setTimeout(() => {
                          if (keys.has(buildWordAudioKey(step.word.id))) {
                            void audioEngine.playWord(step.word.word, { wordId: step.word.id, characterId: 'torajo' });
                          }
                        }, 800);
                        onRecordAttempt(patternId, true, errorsOnStep === 0 ? 0 : 2, undefined, { wordId: step.word.id, readWithoutImage: false });
                        window.setTimeout(() => finishStep(errorsOnStep === 0, step.word.id), 1700);
                      }
                    } else {
                      registerError(
                        () => void audioEngine.playSyllable(piece, { characterId: 'torajo', wordId: step.word.id, syllableIndex: sylIdx }),
                        () => void audioEngine.playSyllable(expected, { characterId: 'torajo', wordId: step.word.id, syllableIndex: picked.length }),
                      );
                    }
                  }}
                  className={`flex min-h-[110px] min-w-[110px] items-center justify-center rounded-[2rem] border-4 border-b-8 px-5 text-5xl font-black disabled:opacity-30 ${showDemo && piece === step.word.syllables[picked.length] ? 'border-emerald-500 bg-emerald-100 text-emerald-950' : familyClass(piece)}`}>
                  {piece}
                </button>
              );
            })}
          </div>
          {showDemo && <p className="text-4xl font-black text-emerald-700">{step.word.syllables.join(' + ')} = {step.word.word} {step.word.drawing}</p>}
        </div>
      )}

      {!celebrating && step.kind === 'frase' && (
        <div className="flex flex-col items-center gap-6">
          <button type="button" onClick={() => void audioEngine.playRecordedPhrase(step.phraseId, step.text)}
            className="flex min-h-[160px] w-full items-center justify-center gap-3 rounded-[2rem] border-4 border-b-8 border-amber-300 bg-amber-50 px-6 text-center text-4xl font-black text-amber-950">
            <Volume2 className="h-10 w-10 shrink-0" /> {step.text}
          </button>
          <button type="button" onClick={() => finishStep(true)}
            className="flex min-h-[80px] w-full max-w-sm items-center justify-center rounded-3xl border-b-8 border-emerald-700 bg-emerald-500 text-white" aria-label="Continuar">
            <ArrowRight className="h-10 w-10" />
          </button>
        </div>
      )}
    </div>
  );
};

// Referências de chaves usadas na montagem (documentação dos formatos aceitos)
void buildSyllableRefAudioKey;
void buildSyllableAudioKey;
