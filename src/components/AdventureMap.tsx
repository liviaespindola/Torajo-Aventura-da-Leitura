import React, { useEffect, useState } from 'react';
import { Lock, Play, RotateCcw, Star, Trophy } from 'lucide-react';
import { TORAJO_CAST } from '../data/assets.ts';
import { CONTRASTIVE_PAIRS, PATTERN_MODULES } from '../data/curriculum.ts';
import { audioEngine } from '../engine/audioEngine.ts';
import {
  listCustomAudioKeys,
  subscribeCustomAudioChanges,
} from '../engine/customAudioStore.ts';
import type { AppState, SyllablePatternId, TorajoCharacterId } from '../types/pedagogy.ts';
import { OfficialCharacterAvatar } from './CharacterCompanion.tsx';
import { WordSyllableReader } from './WordSyllableReader.tsx';

interface AdventureMapProps {
  appState: AppState;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  onStartPattern: (patternId: SyllablePatternId) => void;
}

export const AdventureMap: React.FC<AdventureMapProps> = ({
  appState,
  customAssets,
  onStartPattern,
}) => {
  const mvpModules = PATTERN_MODULES.filter((m) => m.availableInMvp);
  const futureModules = PATTERN_MODULES.filter((m) => !m.availableInMvp);
  const [selectedPairIndex, setSelectedPairIndex] = useState(0);
  const [customAudioKeys, setCustomAudioKeys] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const refresh = () => {
      listCustomAudioKeys().then((keys) => setCustomAudioKeys(new Set(keys)));
    };
    refresh();
    return subscribeCustomAudioChanges(refresh);
  }, []);

  const activePair = CONTRASTIVE_PAIRS[selectedPairIndex] ?? CONTRASTIVE_PAIRS[0];
  const pairHostChar =
    PATTERN_MODULES.find((m) => m.id === activePair.patternId)?.hostCharacter ?? 'torajo';
  const unlockedSet = new Set(appState.unlockedPatterns ?? ['NH']);

  const masteredCount = mvpModules.filter((m) => appState.mastery[m.id]?.mastered).length;
  const currentPhaseMod =
    mvpModules.find((m) => unlockedSet.has(m.id) && !appState.mastery[m.id]?.mastered) ??
    mvpModules.find((m) => m.id === appState.activePatternId) ??
    mvpModules[0];
  const trailPct = Math.round((unlockedSet.size / mvpModules.length) * 100);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 pb-12">
      {/* Banner cênico do Mapa da Trilha */}
      <section className="overflow-hidden rounded-3xl border-2 border-emerald-300 bg-white shadow-sm">
        <div className="relative h-36 w-full overflow-hidden bg-emerald-100 sm:h-44">
          <img
            src="/src/assets/images/torajo_world_landscape_1797119725340.jpg"
            alt="Trilha de Aventura do Mundo Torajo"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-900/25 to-transparent" />
          <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3 text-white">
            <div>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                Mapa da Aventura
              </h1>
              <p className="text-xs font-bold text-emerald-100 sm:text-sm">
                Siga a trilha com a turma para dominar novas sílabas
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-2xl bg-black/45 px-3.5 py-2 text-sm font-black backdrop-blur-sm tabular-nums">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span>
                {masteredCount}/{mvpModules.length} fases dominadas
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 bg-emerald-50/70 px-5 py-3">
          <span className="text-xs font-extrabold text-emerald-950">Progresso na trilha:</span>
          <div className="h-3.5 flex-1 overflow-hidden rounded-xl border border-emerald-200 bg-white p-0.5">
            <div
              className="h-full rounded-lg bg-gradient-to-r from-emerald-400 to-emerald-500 transition-[width] duration-300"
              style={{ width: `${trailPct}%` }}
            />
          </div>
          <span className="text-xs font-black text-emerald-900 tabular-nums">{trailPct}%</span>
        </div>
      </section>

      {/* Trilha de aventura sinuosa vertical */}
      <div className="relative mx-auto max-w-2xl space-y-2 py-2">
        {mvpModules.map((mod, idx) => {
          const mastery = appState.mastery[mod.id];
          const isMastered = mastery?.mastered ?? false;
          const isUnlocked = unlockedSet.has(mod.id) || (mastery && mastery.attempts > 0);
          const isCurrent = currentPhaseMod?.id === mod.id && !isMastered;
          const host = TORAJO_CAST[mod.hostCharacter];
          const accuracy =
            mastery && mastery.attempts > 0
              ? Math.round((mastery.correctAttempts / mastery.attempts) * 100)
              : 0;

          // Sinuosidade responsiva (sem cortar no mobile!)
          const curvePadding =
            idx % 3 === 1 ? 'sm:pl-12' : idx % 3 === 2 ? 'sm:pr-12' : 'sm:px-4';

          return (
            <React.Fragment key={mod.id}>
              <div className={curvePadding}>
                <div
                  className={`relative rounded-3xl border-2 p-4 shadow-sm transition-all sm:p-5 ${
                    isCurrent
                      ? `${host.borderClass} bg-white ring-4 ring-emerald-300/60`
                      : isMastered
                      ? 'border-amber-300 bg-amber-50/40'
                      : isUnlocked
                      ? `${host.borderClass} bg-white`
                      : 'border-slate-200 bg-slate-100/80 opacity-85'
                  }`}
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                      <div className="relative shrink-0">
                        <OfficialCharacterAvatar
                          character={host}
                          sizeClass="h-20 w-20"
                          customAssets={customAssets}
                          className={!isUnlocked ? 'grayscale opacity-75' : ''}
                        />
                        <span
                          className={`absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-white text-xs font-black text-white shadow-sm tabular-nums ${
                            isMastered
                              ? 'bg-amber-500'
                              : isUnlocked
                              ? host.badgeBgClass
                              : 'bg-slate-400'
                          }`}
                        >
                          {idx + 1}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-slate-500">
                          Fase {idx + 1} · Guia: {host.name}
                          {isCurrent ? ' · Você está aqui' : ''}
                        </p>
                        <h2 className="mt-0.5 text-xl font-black text-slate-900">{mod.label}</h2>

                        {/* Letras que serão aprendidas */}
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {mod.exampleSyllables.map((syl) => (
                            <button
                              key={syl}
                              type="button"
                              disabled={!isUnlocked}
                              onClick={() =>
                                audioEngine.playSyllable(syl, {
                                  characterId: mod.hostCharacter,
                                  interrupt: true,
                                })
                              }
                              className={`min-h-[34px] rounded-xl border px-2.5 py-1 text-xs font-black transition-transform active:scale-95 ${
                                isUnlocked
                                  ? 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-sky-50'
                                  : 'border-slate-200 bg-slate-100 text-slate-400'
                              }`}
                            >
                              {syl}
                            </button>
                          ))}
                        </div>

                        {/* Status visual de progresso */}
                        <p className="mt-2 text-xs font-extrabold tabular-nums">
                          {isMastered ? (
                            <span className="inline-flex items-center gap-1 text-amber-800">
                              <Trophy className="h-3.5 w-3.5 text-amber-500" />
                              Concluída · Selo conquistado
                            </span>
                          ) : !isUnlocked ? (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <Lock className="h-3.5 w-3.5" />
                              Complete a fase anterior para abrir
                            </span>
                          ) : mastery && mastery.attempts > 0 ? (
                            <span className="text-emerald-700">
                              Em aventura · {accuracy}% de acertos
                            </span>
                          ) : (
                            <span className="text-sky-700">Pronta para explorar!</span>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Botão de ação da fase */}
                    <div className="shrink-0">
                      {isUnlocked ? (
                        <button
                          type="button"
                          onClick={() => onStartPattern(mod.id)}
                          className={`inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-b-4 px-6 py-3 text-sm font-black text-white transition-all active:translate-y-0.5 active:border-b-2 sm:w-auto whitespace-nowrap ${
                            isMastered
                              ? 'border-amber-600 bg-amber-500 hover:bg-amber-600'
                              : 'border-emerald-700 bg-emerald-500 hover:bg-emerald-600'
                          }`}
                        >
                          {isMastered ? (
                            <>
                              <RotateCcw className="h-4 w-4" />
                              REVISAR
                            </>
                          ) : (
                            <>
                              <Play className="h-4 w-4 fill-current" />
                              JOGAR
                            </>
                          )}
                        </button>
                      ) : (
                        <div className="inline-flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-slate-300 bg-slate-200 px-4 py-2 text-xs font-black text-slate-500 sm:w-auto whitespace-nowrap">
                          <Lock className="h-4 w-4" />
                          Bloqueada
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Conector sinuoso da trilha entre as paradas */}
              {idx < mvpModules.length - 1 && (
                <div className="flex justify-center py-0.5" aria-hidden="true">
                  <svg viewBox="0 0 80 34" className="h-8 w-20 text-emerald-400">
                    <path
                      d={
                        idx % 2 === 0
                          ? 'M20 2 C 20 18, 60 16, 60 32'
                          : 'M60 2 C 60 18, 20 16, 20 32'
                      }
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="5"
                      strokeDasharray="6 6"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Laboratório divertido de sons parecidos */}
      <div className="rounded-3xl border-2 border-sky-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-black text-slate-900">
              Desafio Rápido de Sons Parecidos
            </h2>
            <p className="mt-1 text-sm font-medium text-slate-600">
              Toque nas palavras para separar as sílabas oficiais e ouvir cada som na ordem certa.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              audioEngine.speakWithCharacterVoice({
                characterId: pairHostChar,
                text: activePair.tip,
                context: 'explanation',
                voiceConfig: { interrupt: true },
              })
            }
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border-2 border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-black text-sky-900 hover:bg-sky-100"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Ouvir dica de {TORAJO_CAST[pairHostChar].name}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {CONTRASTIVE_PAIRS.map((pair, idx) => (
            <button
              key={pair.id}
              type="button"
              onClick={() => setSelectedPairIndex(idx)}
              className={`min-h-[44px] rounded-2xl border-2 border-b-4 px-3.5 py-1.5 text-xs font-extrabold transition-all active:translate-y-0.5 active:border-b-2 whitespace-nowrap shrink-0 ${
                idx === selectedPairIndex
                  ? 'border-sky-700 bg-sky-500 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {pair.simpleSyllable} / {pair.complexSyllable}
            </button>
          ))}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border-2 border-slate-200 bg-slate-50/70 p-4">
            <p className="mb-2 text-xs font-extrabold text-slate-500">
              Com {activePair.simpleSyllable}
            </p>
            <WordSyllableReader
              word={activePair.simpleWord}
              wordId={activePair.simpleWord
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')}
              characterId={pairHostChar}
              customAudioKeys={customAudioKeys}
              compact
            />
          </div>

          <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/60 p-4">
            <p className="mb-2 text-xs font-extrabold text-emerald-800">
              Com {activePair.complexSyllable}
            </p>
            <WordSyllableReader
              word={activePair.complexWord}
              wordId={activePair.complexWord
                .toLowerCase()
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')}
              characterId={pairHostChar}
              customAudioKeys={customAudioKeys}
              compact
            />
          </div>
        </div>
        <p className="mt-3 text-sm font-medium text-slate-700">{activePair.tip}</p>
      </div>

      {/* Próximas fases futuras */}
      <div className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="text-sm font-extrabold text-slate-800">
          Próximas fases da trilha de leitura
        </h3>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs font-bold text-slate-600">
          {futureModules.map((fm) => (
            <span key={fm.id} className="inline-flex items-center gap-1">
              <Lock className="h-3.5 w-3.5 text-slate-400" />
              {fm.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
