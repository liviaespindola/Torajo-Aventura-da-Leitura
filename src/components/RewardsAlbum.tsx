import React, { useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Coins,
  Medal,
  ShoppingBag,
  Sparkles,
  Star,
  Target,
  Trophy,
} from 'lucide-react';
import { SHOP_ITEMS, TORAJO_CAST } from '../data/assets.ts';
import { PATTERN_MODULES, WORDS_CATALOG } from '../data/curriculum.ts';
import { computeMissionProgress, MVP_PATTERNS } from '../engine/adaptiveEngine.ts';
import { audioEngine } from '../engine/audioEngine.ts';
import {
  listCustomAudioKeys,
  subscribeCustomAudioChanges,
} from '../engine/customAudioStore.ts';
import { soundFx } from '../engine/soundFx.ts';
import type { AppState, TorajoCharacterId } from '../types/pedagogy.ts';
import { OfficialCharacterAvatar } from './CharacterCompanion.tsx';
import { WordIllustration } from './WordIllustration.tsx';
import { WordSyllableReader } from './WordSyllableReader.tsx';
import { Volume2 } from 'lucide-react';

interface RewardsAlbumProps {
  appState: AppState;
  customAssets?: Partial<Record<TorajoCharacterId, string>>;
  onChangeBadgeColor: (color: string) => void;
  onClaimMission: (missionId: string, rewardCoins: number) => void;
  onBuyShopItem: (itemId: string, cost: number) => void;
  onEquipShopItem: (itemId: string) => void;
}

type HubTab = 'achievements' | 'missions' | 'shop' | 'words';

const BADGE_COLORS = [
  { hex: '#16a34a', label: 'Verde Torajo' },
  { hex: '#0284c7', label: 'Azul Zulmi' },
  { hex: '#ea580c', label: 'Laranja Pessy' },
  { hex: '#dc2626', label: 'Vermelho Morajo' },
  { hex: '#eab308', label: 'Amarelo Linn' },
  { hex: '#db2777', label: 'Rosa Margo' },
];

const ShopItemIllustration: React.FC<{ itemId: string }> = ({ itemId }) => {
  switch (itemId) {
    case 'item-claquete':
      return (
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
          <rect x="10" y="24" width="44" height="30" rx="5" fill="#1e293b" stroke="#0f172a" strokeWidth="2.5" />
          <path d="M10 24 L54 24 L54 32 L10 32 Z" fill="#f8fafc" />
          <path d="M16 24 L22 32 M28 24 L34 32 M40 24 L46 32" stroke="#1e293b" strokeWidth="3" />
          <path d="M9 21 L51 11 L53 19 L11 29 Z" fill="#10b981" stroke="#065f46" strokeWidth="2.2" />
          <path d="M17 19 L22 26 M29 16 L34 23 M41 13 L46 20" stroke="#ffffff" strokeWidth="2.8" />
          <circle cx="32" cy="43" r="6" fill="#34d399" />
          <polygon points="30,40 36,43 30,46" fill="#064e3b" />
        </svg>
      );
    case 'item-lupa-pessy':
      return (
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
          <line x1="37" y1="37" x2="53" y2="53" stroke="#9a3412" strokeWidth="7" strokeLinecap="round" />
          <line x1="37" y1="37" x2="53" y2="53" stroke="#f97316" strokeWidth="4" strokeLinecap="round" />
          <circle cx="27" cy="27" r="15" fill="#ffedd5" stroke="#c2410c" strokeWidth="3.5" />
          <circle cx="27" cy="27" r="11" fill="#e0f2fe" />
          <path d="M21 21 Q25 18 30 20" fill="none" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="29" cy="29" r="3" fill="#fb923c" />
        </svg>
      );
    case 'item-atelier-zulmi':
      return (
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
          <rect x="14" y="18" width="18" height="30" rx="3" fill="#38bdf8" stroke="#0369a1" strokeWidth="2.5" />
          <rect x="12" y="14" width="22" height="5" rx="2" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
          <rect x="12" y="47" width="22" height="5" rx="2" fill="#e2e8f0" stroke="#475569" strokeWidth="2" />
          <line x1="15" y1="26" x2="31" y2="26" stroke="#bae6fd" strokeWidth="2" />
          <line x1="15" y1="34" x2="31" y2="34" stroke="#bae6fd" strokeWidth="2" />
          <line x1="15" y1="41" x2="31" y2="41" stroke="#bae6fd" strokeWidth="2" />
          <circle cx="45" cy="27" r="9" fill="#f472b6" stroke="#9d174d" strokeWidth="2.5" />
          <circle cx="42" cy="24" r="1.4" fill="#fff" />
          <circle cx="48" cy="24" r="1.4" fill="#fff" />
          <circle cx="42" cy="30" r="1.4" fill="#fff" />
          <circle cx="48" cy="30" r="1.4" fill="#fff" />
          <circle cx="45" cy="45" r="7" fill="#facc15" stroke="#a16207" strokeWidth="2.2" />
        </svg>
      );
    case 'item-microfone-verade':
      return (
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
          <rect x="27" y="34" width="10" height="20" rx="3" fill="#312e81" stroke="#1e1b4b" strokeWidth="2.2" />
          <circle cx="32" cy="24" r="13" fill="#818cf8" stroke="#312e81" strokeWidth="2.8" />
          <line x1="20" y1="24" x2="44" y2="24" stroke="#312e81" strokeWidth="2.2" />
          <path d="M23 18 L41 18 M23 30 L41 30" stroke="#4f46e5" strokeWidth="2" />
          <circle cx="32" cy="42" r="2.2" fill="#facc15" />
          <path d="M13 18 Q10 24 13 30 M51 18 Q54 24 51 30" fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'item-caderno-morajo':
      return (
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
          <rect x="14" y="11" width="36" height="43" rx="5" fill="#ef4444" stroke="#991b1b" strokeWidth="2.8" />
          <rect x="14" y="11" width="8" height="43" rx="2" fill="#b91c1c" />
          <rect x="26" y="18" width="18" height="11" rx="2" fill="#fef2f2" stroke="#fca5a5" strokeWidth="1.5" />
          <line x1="29" y1="22" x2="41" y2="22" stroke="#dc2626" strokeWidth="2" />
          <line x1="29" y1="26" x2="38" y2="26" stroke="#f87171" strokeWidth="2" />
          <circle cx="35" cy="40" r="6" fill="#fca5a5" />
          <path d="M35 33 Q37 30 39 32" fill="none" stroke="#16a34a" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" className="h-14 w-14" aria-hidden="true">
          <rect x="10" y="20" width="44" height="29" rx="6" fill="#f59e0b" stroke="#92400e" strokeWidth="2.8" />
          <rect x="22" y="13" width="20" height="8" rx="3" fill="#fbbf24" stroke="#92400e" strokeWidth="2.4" />
          <circle cx="32" cy="35" r="10" fill="#1e293b" stroke="#fef3c7" strokeWidth="2.5" />
          <circle cx="32" cy="35" r="5" fill="#38bdf8" />
          <circle cx="46" cy="27" r="2.5" fill="#fef08a" />
        </svg>
      );
  }
};

export const RewardsAlbum: React.FC<RewardsAlbumProps> = ({
  appState,
  customAssets,
  onChangeBadgeColor,
  onClaimMission,
  onBuyShopItem,
  onEquipShopItem,
}) => {
  const [activeTab, setActiveTab] = useState<HubTab>('achievements');
  const [customAudioKeys, setCustomAudioKeys] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    const refresh = () => {
      listCustomAudioKeys().then((keys) => setCustomAudioKeys(new Set(keys)));
    };
    refresh();
    return subscribeCustomAudioChanges(refresh);
  }, []);

  const unlockedList = Object.values(appState.collectedWords);
  const independentCount = unlockedList.filter((w) => w.readWithoutImage).length;
  const masteredCount = MVP_PATTERNS.filter((pid) => appState.mastery[pid]?.mastered).length;
  const missionsStatus = computeMissionProgress(appState);
  const claimableMissionsCount = missionsStatus.filter((m) => m.completed && !m.claimed).length;
  const equippedItem = SHOP_ITEMS.find((i) => i.id === appState.equippedShopItemId) ?? SHOP_ITEMS[0];

  const achievements = [
    {
      id: 'first-ep',
      title: 'Primeiro Passo',
      desc: 'Concluiu 1 fase na trilha de aventura',
      unlocked: appState.sessions.length >= 1,
      border: 'border-emerald-300 bg-emerald-50',
      iconType: 'medal',
    },
    {
      id: 'independent-reader',
      title: 'Detetive das Palavras',
      desc: 'Leu uma palavra nova antes do desenho',
      unlocked: independentCount >= 1,
      border: 'border-orange-300 bg-orange-50',
      iconType: 'trophy',
    },
    {
      id: 'joyful-streak',
      title: 'Coleção de Estrelas',
      desc: 'Reuniu 9 estrelas praticando com calma',
      unlocked: appState.stars >= 9,
      border: 'border-amber-300 bg-amber-50',
      iconType: 'star',
    },
    {
      id: 'word-collector',
      title: 'Álbum Recheado',
      desc: 'Conquistou 6 palavras diferentes',
      unlocked: unlockedList.length >= 6,
      border: 'border-sky-300 bg-sky-50',
      iconType: 'medal',
    },
    {
      id: 'shop-fan',
      title: 'Mochila de Aventura',
      desc: 'Desbloqueou um item novo na Loja',
      unlocked: appState.ownedShopItems.length >= 2,
      border: 'border-pink-300 bg-pink-50',
      iconType: 'medal',
    },
    {
      id: 'pattern-master',
      title: 'Troféu das Sílabas',
      desc: 'Dominou 1 fase completa da trilha',
      unlocked: masteredCount >= 1,
      border: 'border-indigo-300 bg-indigo-50',
      iconType: 'trophy',
    },
  ];

  const unlockedBadgesCount = achievements.filter((a) => a.unlocked).length;
  const achPct = Math.round((unlockedBadgesCount / achievements.length) * 100);

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-4 pb-12">
      {/* Cabeçalho de Conquistas, Estrelas e Troféus */}
      <div className="rounded-3xl border-2 border-amber-300 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">
              Conquistas e Loja
            </h1>
            <p className="mt-1 text-sm font-medium text-slate-600">
              Item equipado: <strong className="text-slate-900">{equippedItem.title}</strong>
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-1.5 rounded-2xl border-2 border-amber-300 bg-amber-50 px-3.5 py-2 text-base font-black text-amber-900 tabular-nums">
              <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
              <span>{appState.stars}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-2xl border-2 border-emerald-300 bg-emerald-50 px-3.5 py-2 text-base font-black text-emerald-900 tabular-nums">
              <Coins className="h-5 w-5 text-emerald-600" />
              <span>{appState.coins}</span>
            </div>
          </div>
        </div>

        {/* Barra de progresso das medalhas */}
        <div className="mt-4 flex items-center gap-3">
          <span className="text-xs font-extrabold text-slate-600">
            Troféus e medalhas:
          </span>
          <div className="h-3.5 flex-1 overflow-hidden rounded-xl border border-amber-200 bg-amber-50 p-0.5">
            <div
              className="h-full rounded-lg bg-amber-400 transition-[width] duration-300"
              style={{ width: `${achPct}%` }}
            />
          </div>
          <span className="text-xs font-black text-amber-900 tabular-nums">
            {unlockedBadgesCount}/{achievements.length}
          </span>
        </div>

        {/* Abas fáceis para tocar */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab('achievements')}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 py-2 text-xs font-black transition-all active:translate-y-0.5 active:border-b-2 sm:text-sm ${
              activeTab === 'achievements'
                ? 'border-amber-600 bg-amber-400 text-amber-950'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Trophy className="h-4 w-4" />
            Troféus
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('missions')}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 py-2 text-xs font-black transition-all active:translate-y-0.5 active:border-b-2 sm:text-sm ${
              activeTab === 'missions'
                ? 'border-emerald-700 bg-emerald-500 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Target className="h-4 w-4" />
            Missões {claimableMissionsCount > 0 ? `(${claimableMissionsCount})` : ''}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('shop')}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 py-2 text-xs font-black transition-all active:translate-y-0.5 active:border-b-2 sm:text-sm ${
              activeTab === 'shop'
                ? 'border-sky-700 bg-sky-500 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            Loja ({SHOP_ITEMS.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('words')}
            className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border-2 border-b-4 px-3 py-2 text-xs font-black transition-all active:translate-y-0.5 active:border-b-2 sm:text-sm ${
              activeTab === 'words'
                ? 'border-indigo-700 bg-indigo-500 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Palavras ({unlockedList.length})
          </button>
        </div>
      </div>

      {/* ABA 1: TROFÉUS E MEDALHAS */}
      {activeTab === 'achievements' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className={`rounded-3xl border-2 p-5 shadow-sm ${
                  ach.unlocked ? ach.border : 'border-slate-200 bg-slate-50 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between">
                  {ach.iconType === 'trophy' ? (
                    <Trophy
                      className={`h-8 w-8 ${ach.unlocked ? 'text-amber-500' : 'text-slate-400'}`}
                    />
                  ) : ach.iconType === 'star' ? (
                    <Star
                      className={`h-8 w-8 ${
                        ach.unlocked ? 'fill-amber-400 text-amber-500' : 'text-slate-400'
                      }`}
                    />
                  ) : (
                    <Medal
                      className={`h-8 w-8 ${ach.unlocked ? 'text-emerald-600' : 'text-slate-400'}`}
                    />
                  )}
                  <span className="text-xs font-black text-slate-600">
                    {ach.unlocked ? 'Conquistado' : 'Em breve'}
                  </span>
                </div>
                <p className="mt-3 text-lg font-black text-slate-900">{ach.title}</p>
                <p className="mt-1 text-xs font-semibold text-slate-600">{ach.desc}</p>
              </div>
            ))}
          </div>

          <div className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-black text-slate-900">Cor favorita do seu emblema</h2>
            <div className="mt-3 flex flex-wrap gap-3">
              {BADGE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  aria-label={c.label}
                  onClick={() => onChangeBadgeColor(c.hex)}
                  className={`h-12 w-12 rounded-2xl border-2 transition-transform ${
                    appState.profile.avatarBadgeColor === c.hex
                      ? 'scale-110 border-slate-900 shadow-md'
                      : 'border-white shadow-sm'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ABA 2: MISSÕES */}
      {activeTab === 'missions' && (
        <div className="space-y-4">
          {missionsStatus.map(({ mission, current, completed, claimed }) => {
            const host = TORAJO_CAST[mission.hostCharacter];
            const pct = Math.min(100, Math.round((current / mission.target) * 100));

            return (
              <div
                key={mission.id}
                className={`flex flex-col justify-between gap-4 rounded-3xl border-2 bg-white p-5 shadow-sm sm:flex-row sm:items-center ${
                  completed && !claimed ? 'border-amber-400 bg-amber-50/30' : 'border-slate-200'
                }`}
              >
                <div className="flex flex-1 items-center gap-4">
                  <OfficialCharacterAvatar
                    character={host}
                    sizeClass="h-16 w-16"
                    customAssets={customAssets}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-black text-slate-900">{mission.title}</h2>
                      <button
                        type="button"
                        onClick={() =>
                          audioEngine.speakWithCharacterVoice({
                            characterId: mission.hostCharacter,
                            text: `${mission.title}. ${mission.description}`,
                            context: 'instruction',
                            voiceConfig: { interrupt: true },
                          })
                        }
                        aria-label={`Ouvir missão ${mission.title}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-sky-50 hover:text-sky-700"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="text-sm font-medium text-slate-600">{mission.description}</p>
                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="h-3.5 flex-1 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                        <div
                          className="h-full rounded-xl bg-emerald-500 transition-[width] duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-xs font-black text-slate-700 tabular-nums">
                        {current}/{mission.target}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {claimed ? (
                    <span className="inline-flex min-h-[46px] items-center gap-1.5 rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-extrabold text-emerald-800">
                      <CheckCircle2 className="h-4 w-4" /> Resgatada
                    </span>
                  ) : completed ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playCoinChime();
                        onClaimMission(mission.id, mission.rewardCoins);
                      }}
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-b-4 border-amber-600 bg-amber-400 px-5 py-2.5 text-sm font-black text-amber-950 hover:bg-amber-500 active:translate-y-0.5 active:border-b-2 whitespace-nowrap"
                    >
                      <Coins className="h-4 w-4" /> Pegar +{mission.rewardCoins} moedas
                    </button>
                  ) : (
                    <span className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-2 text-xs font-extrabold text-slate-600 tabular-nums">
                      <Coins className="h-4 w-4 text-amber-500" /> +{mission.rewardCoins} moedas
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ABA 3: LOJA */}
      {activeTab === 'shop' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          {SHOP_ITEMS.map((item) => {
            const owned = appState.ownedShopItems.includes(item.id);
            const equipped = appState.equippedShopItemId === item.id;
            const canAfford = appState.coins >= item.cost;

            return (
              <div
                key={item.id}
                className={`flex flex-col justify-between rounded-3xl border-2 bg-white p-5 shadow-sm ${
                  equipped ? 'border-emerald-400 bg-emerald-50/30' : 'border-slate-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-slate-100 bg-slate-50">
                      <ShopItemIllustration itemId={item.id} />
                    </div>
                    <Award className="h-5 w-5 text-amber-500" />
                  </div>
                  <h2 className="mt-3 text-lg font-black text-slate-900">{item.title}</h2>
                  <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>

                <div className="mt-4">
                  {equipped ? (
                    <div className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-emerald-300 bg-emerald-100 text-xs font-black text-emerald-900">
                      <Sparkles className="h-4 w-4" /> Equipado
                    </div>
                  ) : owned ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playSuccessChime();
                        onEquipShopItem(item.id);
                      }}
                      className="min-h-[48px] w-full rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-4 py-2 text-sm font-black text-white hover:bg-sky-600 active:translate-y-0.5 active:border-b-2"
                    >
                      Equipar item
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => {
                        soundFx.playCoinChime();
                        onBuyShopItem(item.id, item.cost);
                      }}
                      className={`flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-2xl border-b-4 px-4 py-2 text-sm font-black transition-all active:translate-y-0.5 active:border-b-2 ${
                        canAfford
                          ? 'border-amber-600 bg-amber-400 text-amber-950 hover:bg-amber-500'
                          : 'cursor-not-allowed border-slate-300 bg-slate-200 text-slate-500'
                      }`}
                    >
                      <Coins className="h-4 w-4" />
                      {canAfford ? `Comprar (${item.cost})` : `Faltam ${item.cost - appState.coins}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ABA 4: PALAVRAS */}
      {activeTab === 'words' && (
        <div className="rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="flex items-center gap-2 text-xl font-black text-slate-900">
            <BookOpen className="h-5 w-5 text-indigo-600" /> Palavras Conquistadas ({unlockedList.length})
          </h2>

          {unlockedList.length === 0 ? (
            <p className="mt-3 text-sm font-medium text-slate-600">
              Complete sua primeira fase para colecionar palavras, ver a separação silábica e ouvir cada sílaba!
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {unlockedList.map((entry) => {
                const wordObj = WORDS_CATALOG.find((w) => w.id === entry.wordId);
                if (!wordObj) return null;
                const hostCharId =
                  PATTERN_MODULES.find((m) => m.id === wordObj.targetPattern)?.hostCharacter ??
                  'torajo';
                return (
                  <div
                    key={wordObj.id}
                    className="flex flex-col gap-3 rounded-3xl border-2 border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="flex items-center gap-3.5">
                      <WordIllustration
                        illustrationId={wordObj.illustrationId}
                        word={wordObj.word}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-extrabold text-slate-500">
                          Grupo {wordObj.targetPattern}
                        </p>
                        <p className="text-xl font-black text-slate-900">{wordObj.word}</p>
                        {entry.readWithoutImage && (
                          <span className="mt-0.5 inline-block text-[11px] font-extrabold text-emerald-700">
                            Lida sozinha sem figura
                          </span>
                        )}
                      </div>
                    </div>
                    <WordSyllableReader
                      word={wordObj.word}
                      wordId={wordObj.id}
                      syllables={wordObj.syllables}
                      characterId={hostCharId}
                      customAudioKeys={customAudioKeys}
                      syllableAudioUrls={wordObj.syllableAudioUrls}
                      wordAudioUrl={wordObj.audioUrl}
                      compact
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
