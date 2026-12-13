import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Compass, Home, Lock, Play, Star, X } from 'lucide-react';
import { ACCESSORIES, REDESIGN_WORLDS, SURPRISE_WORLD, type RedesignWorld } from '../data/redesign.ts';
import { WORDS_CATALOG } from '../data/curriculum.ts';
import { ETAPA1_WORDS } from '../data/etapa1.ts';
import { TORAJO_CAST } from '../data/assets.ts';
import { OfficialCharacterAvatar } from './CharacterCompanion.tsx';
import type { AppState, TorajoCharacterId, WorldId } from '../types/pedagogy.ts';

/**
 * Telas da criança do redesenho mobile: Início, Mapa, Trilha e Álbum.
 * Ícones no lugar de textos, no máximo uma linha curta, alvos ≥64px,
 * retrato sem rolagem (100dvh + áreas seguras).
 */

export function worldUnlocked(world: RedesignWorld, state: AppState): boolean {
  if (world.order === 1) return true;
  // Mundos 3 e 4 ainda não têm conteúdo (etapas seguintes do redesenho).
  if (world.order > 2) return false;
  const prev = REDESIGN_WORLDS[world.order - 2];
  if (prev.masteryPattern && state.mastery[prev.masteryPattern]?.mastered) return true;
  // Quem já tinha o padrão deste mundo desbloqueado não perde o acesso.
  const own = world.stops[0]?.patternId;
  return Boolean(own && state.unlockedPatterns.includes(own));
}

export function stopsCompleted(world: RedesignWorld, state: AppState): number {
  const stored = state.trailProgress?.[world.id];
  if (typeof stored === 'number') return Math.min(8, Math.max(0, stored));
  const pattern = world.stops[0]?.patternId;
  if (pattern && state.mastery[pattern]?.mastered) return 8;
  if (!pattern) return 0;
  const sessions = state.sessions.filter((s) => s.patternId === pattern).length;
  return Math.min(7, sessions);
}

const screenShell =
  'mx-auto flex h-[100dvh] w-full max-w-md flex-col overflow-hidden px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]';

interface HomeProps {
  state: AppState;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  onPlay: () => void;
  onMap: () => void;
  onAlbum: () => void;
  onParents: () => void;
}

export const ChildHome: React.FC<HomeProps> = ({ state, customAssets, onPlay, onMap, onAlbum, onParents }) => {
  const accessory = ACCESSORIES.find((a) => a.id === state.equippedAccessoryId);
  return (
    <div className={`${screenShell} bg-emerald-50`}>
      <div className="flex items-center justify-between">
        <span className="flex min-h-[48px] items-center gap-1.5 rounded-full bg-white px-4 text-lg font-black text-amber-600 shadow-sm" aria-label={`${state.albumStars ?? 0} estrelas`}>
          <Star className="h-6 w-6 fill-amber-400 text-amber-500" /> {state.albumStars ?? 0}
        </span>
        <ParentLockButton onOpen={onParents} />
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center">
        {accessory && (
          <span className="absolute top-[6%] z-10 text-6xl" aria-hidden>{accessory.emoji}</span>
        )}
        <OfficialCharacterAvatar
          character={TORAJO_CAST.torajo}
          sizeClass="h-[38dvh] w-[38dvh] max-h-72 max-w-72"
          customAssets={customAssets}
        />
        <p className="mt-2 text-2xl font-black text-emerald-950">Oi, {state.profile.nickname}!</p>
      </div>

      <button
        type="button"
        onClick={onPlay}
        aria-label="Jogar"
        className="flex min-h-[96px] w-full items-center justify-center gap-3 rounded-[2rem] border-b-8 border-emerald-700 bg-emerald-500 text-4xl font-black text-white shadow-md transition-transform duration-200 active:translate-y-1 motion-reduce:transition-none"
      >
        <Play className="h-12 w-12 fill-current" /> JOGAR
      </button>

      <div className="mt-4 flex justify-center gap-6">
        <button type="button" onClick={onMap} aria-label="Mapa" className="flex h-20 w-20 items-center justify-center rounded-[1.5rem] border-b-8 border-sky-700 bg-sky-500 text-white shadow-sm transition-transform duration-200 active:translate-y-1 motion-reduce:transition-none">
          <Compass className="h-10 w-10" />
        </button>
        <button type="button" onClick={onAlbum} aria-label="Álbum" className="flex h-20 w-20 items-center justify-center rounded-[1.5rem] border-b-8 border-amber-600 bg-amber-400 text-white shadow-sm transition-transform duration-200 active:translate-y-1 motion-reduce:transition-none">
          <BookOpen className="h-10 w-10" />
        </button>
      </div>
    </div>
  );
};

/** Cadeado discreto: só abre segurando por 3 segundos (depois vem a conta). */
export const ParentLockButton: React.FC<{ onOpen: () => void }> = ({ onOpen }) => {
  const [holding, setHolding] = useState(0);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef(0);

  const stop = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    setHolding(0);
  };

  return (
    <button
      type="button"
      aria-label="Área dos Pais (segure para abrir)"
      className="relative flex h-16 w-16 touch-none items-center justify-center overflow-hidden rounded-full bg-white/80 text-slate-400 shadow-sm"
      onPointerDown={(e) => {
        e.preventDefault();
        startRef.current = Date.now();
        timerRef.current = window.setInterval(() => {
          const pct = Math.min(1, (Date.now() - startRef.current) / 3000);
          setHolding(pct);
          if (pct >= 1) {
            stop();
            onOpen();
          }
        }, 50);
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
    >
      <span className="absolute bottom-0 left-0 bg-slate-300/70" style={{ height: `${holding * 100}%`, width: '100%' }} aria-hidden />
      <Lock className="relative h-7 w-7" />
    </button>
  );
};

/** Conta simples que confirma que é um adulto. */
export const ParentGate: React.FC<{ onPass: () => void; onCancel: () => void }> = ({ onPass, onCancel }) => {
  const [a, b] = useMemo(() => [3 + Math.floor(Math.random() * 7), 2 + Math.floor(Math.random() * 8)], []);
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(false);
  return (
    <div className={`${screenShell} items-center justify-center bg-slate-50`}>
      <p className="text-xl font-black text-slate-800">Área dos Pais</p>
      <p className="mt-4 text-5xl font-black text-slate-900">{a} + {b} = ?</p>
      <input
        inputMode="numeric"
        pattern="[0-9]*"
        value={value}
        onChange={(e) => { setValue(e.target.value.replace(/\D/g, '')); setWrong(false); }}
        aria-label="Resposta da conta"
        className="mt-6 min-h-[72px] w-40 rounded-3xl border-4 border-slate-300 bg-white text-center text-4xl font-black text-slate-900"
      />
      {wrong && <p className="mt-3 font-bold text-rose-600">Tente de novo.</p>}
      <button
        type="button"
        onClick={() => (Number(value) === a + b ? onPass() : setWrong(true))}
        className="mt-6 flex min-h-[72px] w-full max-w-xs items-center justify-center rounded-3xl border-b-8 border-emerald-700 bg-emerald-500 text-2xl font-black text-white"
      >
        Entrar
      </button>
      <button type="button" onClick={onCancel} aria-label="Voltar" className="mt-4 flex h-16 w-16 items-center justify-center rounded-full bg-white text-slate-600 shadow-sm">
        <Home className="h-8 w-8" />
      </button>
    </div>
  );
};

interface MapProps {
  state: AppState;
  onBack: () => void;
  onOpenWorld: (world: RedesignWorld) => void;
}

export const WorldMap: React.FC<MapProps> = ({ state, onBack, onOpenWorld }) => (
  <div className={`${screenShell} bg-sky-50`}>
    <div className="flex items-center justify-between">
      <button type="button" onClick={onBack} aria-label="Voltar" className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm">
        <Home className="h-8 w-8" />
      </button>
      <span className="text-4xl" aria-hidden>🗺️</span>
      <span className="h-16 w-16" aria-hidden />
    </div>

    <div className="relative flex flex-1 flex-col items-center justify-between py-2">
      {REDESIGN_WORLDS.map((world, i) => {
        const unlocked = worldUnlocked(world, state);
        const done = stopsCompleted(world, state);
        const isCurrent = unlocked && done < 8 && REDESIGN_WORLDS.slice(0, i).every((w) => !worldUnlocked(w, state) || stopsCompleted(w, state) >= 8 || w.order === world.order - 1);
        return (
          <button
            key={world.id}
            type="button"
            disabled={!unlocked}
            onClick={() => onOpenWorld(world)}
            aria-label={unlocked ? `Mundo ${world.shortName}` : `Mundo ${world.shortName} bloqueado`}
            className={`flex w-full max-w-xs items-center gap-4 rounded-[2rem] border-b-8 px-5 py-3 text-left shadow-sm transition-transform duration-200 active:translate-y-1 motion-reduce:transition-none ${i % 2 ? 'translate-x-3' : '-translate-x-3'} ${unlocked ? `${world.buttonClass} text-white` : 'border-slate-300 bg-slate-200 text-slate-500'} ${isCurrent ? 'ring-4 ring-white' : ''}`}
            style={{ minHeight: 76 }}
          >
            <span className="text-5xl" aria-hidden>{world.emoji}</span>
            <span className="flex-1">
              <span className="block text-2xl font-black leading-tight">{world.shortName}</span>
              <span className="flex gap-1" aria-hidden>
                {world.stops.map((s, si) => (
                  <span key={s.id} className={`h-2.5 w-2.5 rounded-full ${si < done ? 'bg-amber-300' : 'bg-white/50'}`} />
                ))}
              </span>
            </span>
            {!unlocked && <Lock className="h-8 w-8" aria-hidden />}
            {done >= 8 && <Star className="h-8 w-8 fill-amber-300 text-amber-300" aria-hidden />}
          </button>
        );
      })}

      <div className="flex w-full max-w-xs -translate-x-3 items-center gap-4 rounded-[2rem] border-b-8 border-slate-300 bg-slate-200 px-5 py-3 text-slate-500" style={{ minHeight: 76 }} aria-label="Mundo surpresa bloqueado">
        <span className="text-5xl" aria-hidden>{SURPRISE_WORLD.emoji}</span>
        <span className="flex-1 text-2xl font-black">{SURPRISE_WORLD.shortName}</span>
        <Lock className="h-8 w-8" aria-hidden />
      </div>
    </div>
  </div>
);

interface TrailProps {
  state: AppState;
  world: RedesignWorld;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  onBack: () => void;
  onPlayStop: (world: RedesignWorld, stopIndex: number) => void;
}

export const WorldTrail: React.FC<TrailProps> = ({ state, world, customAssets, onBack, onPlayStop }) => {
  const done = stopsCompleted(world, state);
  const unlocked = worldUnlocked(world, state);
  return (
    <div className={`${screenShell} ${world.softBg}`}>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} aria-label="Voltar ao mapa" className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm">
          <Compass className="h-8 w-8" />
        </button>
        <span className="text-3xl font-black" style={{ color: world.color }}>{world.emoji} {world.shortName}</span>
        <span className="h-16 w-16" aria-hidden />
      </div>

      <div className="relative flex flex-1 flex-col-reverse items-center justify-between py-2">
        {world.stops.map((stop, i) => {
          const isDone = i < done;
          const isNext = unlocked && i === done;
          const icon = stop.kind === 'historinha' ? '📖' : stop.kind === 'revisao' ? '🔁' : '⭐';
          return (
            <div key={stop.id} className={`relative flex items-center ${i % 2 ? 'translate-x-10' : '-translate-x-10'}`}>
              {isNext && (
                <span className="absolute -left-[4.5rem] z-10 motion-safe:animate-bounce" aria-hidden>
                  <OfficialCharacterAvatar character={TORAJO_CAST.torajo} sizeClass="h-16 w-16" customAssets={customAssets} />
                </span>
              )}
              <button
                type="button"
                disabled={!unlocked || i > done}
                onClick={() => onPlayStop(world, i)}
                aria-label={isDone ? `Parada ${i + 1} feita` : isNext ? `Jogar parada ${i + 1}` : `Parada ${i + 1} bloqueada`}
                className={`flex h-[68px] w-[68px] items-center justify-center rounded-full border-b-8 text-3xl shadow-sm transition-transform duration-200 active:translate-y-1 motion-reduce:transition-none ${isDone ? 'border-amber-600 bg-amber-400 text-white' : isNext ? `${world.buttonClass} text-white ring-4 ring-white` : 'border-slate-300 bg-slate-200 text-slate-400'}`}
              >
                {isDone ? <Check className="h-9 w-9" aria-hidden /> : i > done || !unlocked ? <Lock className="h-7 w-7" aria-hidden /> : <span aria-hidden>{icon}</span>}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface AlbumProps {
  state: AppState;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  onBack: () => void;
  onBuyAccessory: (id: string, cost: number) => void;
  onEquipAccessory: (id: string | null) => void;
}

export const ChildAlbum: React.FC<AlbumProps> = ({ state, customAssets, onBack, onBuyAccessory, onEquipAccessory }) => {
  const stickers = Object.keys(state.collectedWords)
    .map((wordId) => {
      const etapa = ETAPA1_WORDS.find((w) => w.id === wordId);
      if (etapa) return { id: wordId, label: etapa.word, drawing: etapa.drawing };
      const catalog = WORDS_CATALOG.find((w) => w.id === wordId);
      return catalog ? { id: wordId, label: catalog.word, drawing: '⭐' } : null;
    })
    .filter((s): s is { id: string; label: string; drawing: string } => Boolean(s));
  const accessory = ACCESSORIES.find((a) => a.id === state.equippedAccessoryId);

  return (
    <div className={`${screenShell} bg-amber-50`}>
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} aria-label="Voltar" className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm">
          <Home className="h-8 w-8" />
        </button>
        <span className="flex min-h-[48px] items-center gap-1.5 rounded-full bg-white px-4 text-lg font-black text-amber-600 shadow-sm">
          <Star className="h-6 w-6 fill-amber-400 text-amber-500" /> {state.albumStars ?? 0}
        </span>
      </div>

      <div className="relative mx-auto mt-1">
        {accessory && <span className="absolute -top-4 left-1/2 z-10 -translate-x-1/2 text-5xl" aria-hidden>{accessory.emoji}</span>}
        <OfficialCharacterAvatar character={TORAJO_CAST.torajo} sizeClass="h-32 w-32" customAssets={customAssets} />
      </div>

      <div className="mt-3 grid grid-cols-3 justify-items-center gap-2" role="group" aria-label="Acessórios">
        {ACCESSORIES.map((acc) => {
          const owned = (state.ownedAccessories ?? []).includes(acc.id);
          const equipped = state.equippedAccessoryId === acc.id;
          const affordable = (state.albumStars ?? 0) >= acc.cost;
          return (
            <button
              key={acc.id}
              type="button"
              disabled={!owned && !affordable}
              onClick={() => (owned ? onEquipAccessory(equipped ? null : acc.id) : onBuyAccessory(acc.id, acc.cost))}
              aria-label={owned ? (equipped ? 'Tirar acessório' : 'Usar acessório') : `Trocar por ${acc.cost} estrelas`}
              className={`flex h-[72px] w-full max-w-[72px] flex-col items-center justify-center rounded-[1.25rem] border-b-8 bg-white shadow-sm transition-transform duration-200 active:translate-y-1 motion-reduce:transition-none ${equipped ? 'border-emerald-500 ring-4 ring-emerald-200' : 'border-slate-200'} ${!owned && !affordable ? 'opacity-40' : ''}`}
            >
              <span className="text-3xl" aria-hidden>{acc.emoji}</span>
              {!owned && (
                <span className="flex items-center gap-0.5 text-sm font-black text-amber-600">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-500" />{acc.cost}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 min-h-0 flex-1 overflow-y-auto rounded-[2rem] bg-white/80 p-4">
        {stickers.length === 0 ? (
          <p className="flex h-full items-center justify-center text-6xl" aria-label="Nenhuma figurinha ainda">🌱</p>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {stickers.map((s) => (
              <div key={s.id} className="flex min-h-[96px] flex-col items-center justify-center rounded-3xl bg-amber-50 px-2 py-3 text-center">
                <span className="text-4xl" aria-hidden>{s.drawing}</span>
                <span className="mt-1 text-lg font-black tracking-wide text-slate-800">{s.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const GameTopBar: React.FC<{ onExit: () => void }> = ({ onExit }) => (
  <button
    type="button"
    onClick={onExit}
    aria-label="Sair do jogo"
    className="absolute left-[max(0.75rem,env(safe-area-inset-left))] top-[max(0.75rem,env(safe-area-inset-top))] z-20 flex h-16 w-16 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm"
  >
    <X className="h-8 w-8" />
  </button>
);

// Mantém o import de WorldId usado pelos consumidores deste módulo.
export type { WorldId };
