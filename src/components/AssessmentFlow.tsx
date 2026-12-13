import React, { useState } from 'react';
import { Volume2 } from 'lucide-react';
import { PLACEMENT_ITEMS } from '../data/curriculum.ts';
import { audioEngine } from '../engine/audioEngine.ts';
import { resolveWorldGuideVoiceId } from '../engine/characterVoices.ts';
import { soundFx } from '../engine/soundFx.ts';
import type { SyllablePatternId, TorajoCharacterId, WorldId } from '../types/pedagogy.ts';
import { CharacterCompanion } from './CharacterCompanion.tsx';

interface AssessmentFlowProps {
  worldId: WorldId;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  onComplete: (recommendedPattern: SyllablePatternId) => void;
  onSkip: () => void;
}

export const AssessmentFlow: React.FC<AssessmentFlowProps> = ({
  worldId,
  customAssets,
  onComplete,
  onSkip,
}) => {
  const [index, setIndex] = useState(0);
  const [hitsByPattern, setHitsByPattern] = useState<Record<string, boolean>>({});

  const item = PLACEMENT_ITEMS[index];
  // Quem narra a descoberta é o guia do mundo, com a própria voz em
  // todas as perguntas e palavras (no Mundo Torajo, o Torajo).
  const guideVoiceId = resolveWorldGuideVoiceId(worldId);

  const handleAnswer = (chosen: string) => {
    const ok = chosen === item.correctWord;
    if (ok) {
      soundFx.playSuccessChime();
    } else {
      soundFx.playGentleTryAgain();
    }
    const nextHits = { ...hitsByPattern, [item.targetPattern]: ok };
    setHitsByPattern(nextHits);

    if (index + 1 < PLACEMENT_ITEMS.length) {
      setIndex(index + 1);
    } else {
      let recommended: SyllablePatternId = 'NH';
      if (nextHits['NH'] && !nextHits['LH']) recommended = 'LH';
      else if (nextHits['NH'] && nextHits['LH'] && !nextHits['CH']) recommended = 'CH';
      else if (nextHits['NH'] && nextHits['LH'] && nextHits['CH'] && !nextHits['BR']) recommended = 'BR';
      else if (nextHits['NH'] && nextHits['LH'] && nextHits['CH'] && nextHits['BR'] && !nextHits['TR'])
        recommended = 'TR';
      else if (nextHits['NH'] && nextHits['LH'] && nextHits['CH'] && nextHits['BR'] && nextHits['TR'])
        recommended = 'ÃO';
      onComplete(recommended);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4">
      <CharacterCompanion
        worldId={worldId}
        characterId={worldId === 'universo-torajo' ? 'torajo' : undefined}
        voiceCharacterId={guideVoiceId}
        customAssets={customAssets}
        message="Bora fazer um teste rapidinho e super leve de 6 perguntinhas para eu preparar a melhor fase para você!"
      />

      <div className="rounded-3xl border-2 border-emerald-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4 text-xs font-extrabold text-slate-500">
          <span className="tabular-nums">
            Descoberta inicial · Passo {index + 1} de {PLACEMENT_ITEMS.length}
          </span>
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[40px] px-2 font-extrabold text-emerald-700 underline-offset-4 hover:underline whitespace-nowrap shrink-0"
          >
            Começar direto
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-black text-slate-900">{item.prompt}</h2>
          <button
            type="button"
            onClick={() =>
              audioEngine.speakWithCharacterVoice({
                characterId: guideVoiceId,
                text: item.prompt,
                context: 'question',
                voiceConfig: { interrupt: true },
              })
            }
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-900 hover:bg-emerald-100"
          >
            <Volume2 className="h-4 w-4" />
            Ouvir pergunta
          </button>
        </div>

        <div className="mt-4">
          <button
            type="button"
            onClick={() =>
              audioEngine.speakWithCharacterVoice({
                characterId: guideVoiceId,
                text: item.correctWord,
                context: 'word',
                voiceConfig: {
                  wordId: item.correctWord.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
                  slow: true,
                  interrupt: true,
                },
              })
            }
            className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-5 py-2.5 text-base font-extrabold text-white transition-all hover:bg-sky-600 active:translate-y-0.5 active:border-b-2"
          >
            <Volume2 className="h-5 w-5" />
            Ouvir a palavra
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {item.options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => handleAnswer(opt)}
              className="min-h-[64px] rounded-2xl border-2 border-slate-200 border-b-4 bg-slate-50 px-4 py-3 text-xl font-black tracking-wide text-slate-900 transition-all hover:border-emerald-400 hover:bg-emerald-50 active:translate-y-0.5 active:border-b-2"
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
