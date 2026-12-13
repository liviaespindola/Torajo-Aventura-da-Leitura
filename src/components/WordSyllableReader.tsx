import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Volume2 } from 'lucide-react';
import { audioEngine, type ActiveSyllablePlayback } from '../engine/audioEngine.ts';
import type { CharacterVoiceId } from '../engine/characterVoices.ts';
import { hasCustomSyllableWav } from '../engine/customAudioStore.ts';
import { syllabifyPtBr } from '../lib/ptbrSyllabifier.ts';

interface WordSyllableReaderProps {
  word: string;
  wordId?: string;
  syllables?: string[];
  characterId: CharacterVoiceId;
  customAudioKeys: Set<string>;
  syllableAudioUrls?: string[];
  wordAudioUrl?: string;
  compact?: boolean;
  highlightIndex?: number;
}

export const WordSyllableReader: React.FC<WordSyllableReaderProps> = ({
  word,
  wordId,
  syllables,
  characterId,
  customAudioKeys,
  syllableAudioUrls,
  wordAudioUrl,
  compact = false,
  highlightIndex,
}) => {
  const [activeStep, setActiveStep] = useState<ActiveSyllablePlayback>({ syllableIndex: null });
  const [strictWav, setStrictWav] = useState<boolean>(() => audioEngine.getStatus().strictSyllableWavOnly);

  useEffect(() => {
    const unsubStep = audioEngine.subscribeActiveSyllableStep((step) => {
      setActiveStep(step);
    });
    const unsubStatus = audioEngine.subscribeStatus((st) => {
      setStrictWav(st.strictSyllableWavOnly);
    });
    return () => {
      unsubStep();
      unsubStatus();
    };
  }, []);

  const seg = syllabifyPtBr(word);
  const finalSyllables =
    syllables && syllables.length > 0 ? syllables : seg.syllables;

  const isPlayingThisWord =
    activeStep.syllableIndex !== null &&
    ((wordId && activeStep.wordId === wordId) ||
      activeStep.word?.toUpperCase() === seg.word);

  const missingWavsCount = finalSyllables.filter(
    (syl, idx) =>
      !syllableAudioUrls?.[idx] &&
      !hasCustomSyllableWav(customAudioKeys, syl, wordId, idx),
  ).length;

  const handlePlayAllInOrder = () => {
    audioEngine.playSyllablesThenWord(
      {
        id: wordId ?? seg.word.toLowerCase(),
        word: seg.word,
        syllables: finalSyllables,
        audioUrl: wordAudioUrl,
        syllableAudioUrls,
      },
      characterId,
      true,
    );
  };

  return (
    <div className="space-y-3">
      {/* 1. Palavra completa + separação oficial + contagem de sílabas */}
      <button
        type="button"
        onClick={handlePlayAllInOrder}
        className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 border-b-4 border-sky-300 bg-sky-50/70 text-left transition-all hover:bg-sky-100/80 active:translate-y-0.5 active:border-b-2 ${
          compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5'
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span
              className={`font-black tracking-wide text-slate-950 ${
                compact ? 'text-xl' : 'text-2xl sm:text-3xl'
              }`}
            >
              {seg.word}
            </span>
            <span className="text-xs font-extrabold text-sky-800">
              {finalSyllables.join(' - ')} · {finalSyllables.length}{' '}
              {finalSyllables.length === 1 ? 'sílaba' : 'sílabas'}
            </span>
          </div>
        </div>
        <span className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-black text-white shadow-sm">
          <Volume2 className="h-4 w-4" />
          Sílabas
        </span>
      </button>

      {/* 2. Sílabas separadas e clicáveis em ordem */}
      <div className="flex flex-wrap items-center gap-2">
        {finalSyllables.map((syl, idx) => {
          const hasWav = Boolean(
            syllableAudioUrls?.[idx] ||
              hasCustomSyllableWav(customAudioKeys, syl, wordId, idx),
          );
          const isActive = isPlayingThisWord && activeStep.syllableIndex === idx;
          const isTarget = highlightIndex === idx;

          return (
            <button
              key={`${syl}-${idx}`}
              type="button"
              onClick={() =>
                audioEngine.playSyllable(syl, {
                  wordContext: seg.word,
                  wordId: wordId ?? seg.word.toLowerCase(),
                  syllableIndex: idx,
                  characterId,
                  audioUrl: syllableAudioUrls?.[idx],
                  interrupt: true,
                })
              }
              className={`flex min-h-[56px] min-w-[64px] flex-col items-center justify-center rounded-2xl border-2 border-b-4 px-3.5 py-2 transition-all active:translate-y-0.5 active:border-b-2 ${
                isActive
                  ? 'scale-105 border-emerald-600 bg-emerald-500 text-white shadow-md'
                  : isTarget
                  ? 'border-amber-400 bg-amber-50 text-amber-950 hover:bg-amber-100'
                  : 'border-slate-300 bg-white text-slate-900 hover:border-sky-400 hover:bg-sky-50'
              }`}
            >
              <span className={compact ? 'text-lg font-black' : 'text-2xl font-black'}>
                {syl}
              </span>
              <span
                className={`mt-0.5 flex items-center gap-1 text-[10px] font-extrabold ${
                  isActive
                    ? 'text-emerald-50'
                    : hasWav
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                {hasWav ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" /> WAV
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-3 w-3" /> Sem WAV
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {strictWav && missingWavsCount > 0 && (
        <p className="text-[11px] font-bold text-amber-800">
          {missingWavsCount}{' '}
          {missingWavsCount === 1 ? 'sílaba ainda sem arquivo WAV' : 'sílabas ainda sem arquivo WAV'}{' '}
          (pronúncia não inventada). Envie os arquivos .wav na aba Conferência.
        </p>
      )}
    </div>
  );
};
