import React, { useMemo, useState } from 'react';
import { Play, Volume2 } from 'lucide-react';
import { PLACEMENT_ITEMS } from '../data/curriculum.ts';
import { audioEngine } from '../engine/audioEngine.ts';
import { soundFx } from '../engine/soundFx.ts';
import type { SyllablePatternId, TorajoCharacterId, WorldId } from '../types/pedagogy.ts';

interface AssessmentFlowProps {
  worldId: WorldId;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  onComplete: (recommendedPattern: SyllablePatternId) => void;
  onSkip: () => void;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Verificação inicial curta e falada, em ordem: vogais → M/L/V → NH → LH → CH
 * → BR → PR → TR → ÃO. Para no primeiro erro (sem pular fases): a fase
 * recomendada é a primeira que a criança ainda não domina.
 */
export const AssessmentFlow: React.FC<AssessmentFlowProps> = ({ onComplete }) => {
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const orderedItems = useMemo(() => {
    const order: SyllablePatternId[] = ['VOGAIS', 'MLV', 'NH', 'LH', 'CH', 'BR', 'PR', 'TR', 'ÃO'];
    return order
      .map((pid) => PLACEMENT_ITEMS.find((i) => i.targetPattern === pid))
      .filter((i): i is (typeof PLACEMENT_ITEMS)[number] => Boolean(i));
  }, []);
  const item = orderedItems[index];
  const options = useMemo(() => shuffle(item.options), [item]);

  const speakItem = () => {
    void audioEngine
      .playRecordedPhrase('instrucao-encontrar', 'Ouça o som e toque na peça certa.')
      .then(() =>
        audioEngine.speakWithCharacterVoice({
          characterId: 'torajo',
          text: item.correctWord,
          context: 'word',
          voiceConfig: {
            wordId: item.correctWord.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
            slow: true,
          },
        }),
      );
  };

  const handleAnswer = (chosen: string) => {
    if (chosen !== item.correctWord) {
      soundFx.playGentleTryAgain();
      onComplete(item.targetPattern);
      return;
    }
    soundFx.playSuccessChime();
    if (index + 1 < orderedItems.length) {
      setIndex(index + 1);
      window.setTimeout(speakItem, 600);
    } else {
      onComplete('ÃO');
    }
  };

  if (!started) {
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 p-6 text-center">
        <div className="text-8xl" aria-hidden>🦜</div>
        <button
          type="button"
          onClick={() => {
            setStarted(true);
            window.setTimeout(speakItem, 300);
          }}
          className="flex min-h-[88px] w-full max-w-sm items-center justify-center gap-3 rounded-3xl border-b-8 border-emerald-700 bg-emerald-500 px-8 text-3xl font-black text-white active:translate-y-1"
        >
          <Play className="h-10 w-10 fill-current" /> JOGAR
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 p-4">
      <div className="flex items-center justify-between">
        <div className="flex gap-1.5" aria-hidden>
          {orderedItems.map((_, i) => (
            <span key={i} className={`h-3.5 w-3.5 rounded-full ${i <= index ? 'bg-emerald-500' : 'bg-slate-200'}`} />
          ))}
        </div>
        <button
          type="button"
          onClick={speakItem}
          aria-label="Ouvir de novo"
          className="flex min-h-[72px] min-w-[72px] items-center justify-center rounded-full border-b-8 border-sky-700 bg-sky-500 text-white"
        >
          <Volume2 className="h-10 w-10" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-4">
        {options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => handleAnswer(opt)}
            className="min-h-[88px] rounded-3xl border-4 border-b-8 border-slate-200 bg-white px-6 text-4xl font-black tracking-wide text-slate-900 active:translate-y-1"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  );
};
