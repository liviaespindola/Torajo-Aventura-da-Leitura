import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AudioLines,
  Coins,
  Compass,
  Globe,
  Home,
  Lock,
  Play,
  Settings,
  Star,
  Trophy,
  User as UserIcon,
  Volume2,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { AdventureMap } from './components/AdventureMap.tsx';
import { AssessmentFlow } from './components/AssessmentFlow.tsx';
import {
  CharacterCompanion,
  OfficialCharacterAvatar,
  TorajoCastShowcase,
} from './components/CharacterCompanion.tsx';
import { ParentDashboard } from './components/ParentDashboard.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton.tsx';
import { PronunciationReview } from './components/PronunciationReview.tsx';
import { RewardsAlbum } from './components/RewardsAlbum.tsx';
import { SessionRunner, type SessionSummaryPayload } from './components/SessionRunner.tsx';
import { SHOP_ITEMS, TORAJO_CAST, getCustomCharacterAssets } from './data/assets.ts';
import { PATTERN_MODULES } from './data/curriculum.ts';
import { VERADE_PLAZA_BANNER, WORLDS } from './data/worlds.ts';
import {
  MVP_PATTERNS,
  getNextPatternToUnlock,
  getPatternsUpTo,
  recordPatternAttempt,
} from './engine/adaptiveEngine.ts';
import { audioEngine } from './engine/audioEngine.ts';
import {
  fetchCloudState,
  loadAppState,
  resetCloudState,
  resetLocalAppState,
  saveAppState,
  saveCloudState,
} from './engine/storage.ts';
import { auth, logOut, signInWithGoogle } from './lib/firebase.ts';
import type {
  AppState,
  ErrorProfile,
  HintLevel,
  SyllablePatternId,
  TorajoCharacterId,
  WorldId,
} from './types/pedagogy.ts';

type Screen =
  | 'home'
  | 'worlds'
  | 'profile'
  | 'assessment'
  | 'session'
  | 'map'
  | 'album'
  | 'review'
  | 'parents';

export function App() {
  const [appState, setAppState] = useState<AppState>(() => loadAppState());
  const [screen, setScreen] = useState<Screen>('home');
  const [selectedWorld, setSelectedWorld] = useState<WorldId>(appState.profile.favoriteWorld);
  const [forcedPatternId, setForcedPatternId] = useState<SyllablePatternId | undefined>(undefined);
  const [sessionRunKey, setSessionRunKey] = useState(0);
  const [bannerImgErrors, setBannerImgErrors] = useState<Record<string, boolean>>({});
  const [customAssets, setCustomAssets] = useState<Partial<Record<TorajoCharacterId, string>>>(() =>
    getCustomCharacterAssets(),
  );
  const [homeCompanionMessage, setHomeCompanionMessage] = useState(
    'Olá! Vamos continuar nossa aventura pelas sílabas? Toque em Continuar Aventura para jogar!',
  );
  const [homeCompanionChar, setHomeCompanionChar] = useState<TorajoCharacterId>('torajo');

  // Auth & Cloud SQL sync state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);

  useEffect(() => {
    audioEngine.configure(appState.profile.audioVolume, appState.profile.audioRate);
    saveAppState(appState);
  }, [appState]);

  const syncDownOrUp = useCallback(async (user: User, currentLocal: AppState) => {
    setCloudSyncing(true);
    setCloudError(null);
    try {
      const cloud = await fetchCloudState();
      if (cloud && cloud.profile) {
        setAppState((prev) => ({
          ...prev,
          ...cloud,
          profile: {
            ...prev.profile,
            ...cloud.profile,
          },
          mastery: {
            ...prev.mastery,
            ...(cloud.mastery || {}),
          },
          collectedWords: {
            ...prev.collectedWords,
            ...(cloud.collectedWords || {}),
          },
          unlockedPatterns:
            cloud.unlockedPatterns && cloud.unlockedPatterns.length > prev.unlockedPatterns.length
              ? cloud.unlockedPatterns
              : prev.unlockedPatterns,
          stars: Math.max(prev.stars, cloud.stars ?? 0),
          coins: Math.max(prev.coins, cloud.coins ?? 30),
          ownedShopItems: Array.from(
            new Set([...(prev.ownedShopItems || []), ...(cloud.ownedShopItems || [])]),
          ),
          claimedMissions: Array.from(
            new Set([...(prev.claimedMissions || []), ...(cloud.claimedMissions || [])]),
          ),
          sessions:
            (cloud.sessions?.length ?? 0) >= prev.sessions.length
              ? cloud.sessions ?? prev.sessions
              : prev.sessions,
        }));
      } else if (user) {
        await saveCloudState(currentLocal);
      }
    } catch (error) {
      console.error(error);
      setCloudError('Não foi possível sincronizar agora; seus dados continuam salvos neste aparelho.');
    } finally {
      setCloudSyncing(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (user) {
        syncDownOrUp(user, loadAppState());
      }
    });
    return () => unsub();
  }, [syncDownOrUp]);

  useEffect(() => {
    if (!firebaseUser) return;
    const timer = window.setTimeout(() => {
      saveCloudState(appState).catch(() => {});
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [appState, firebaseUser]);

  const activeWorld = WORLDS[selectedWorld];
  const equippedItem = SHOP_ITEMS.find((i) => i.id === appState.equippedShopItemId) ?? SHOP_ITEMS[0];
  const mvpModules = PATTERN_MODULES.filter((m) => m.availableInMvp);
  const unlockedSet = new Set(appState.unlockedPatterns ?? ['NH']);
  const currentPhaseMod =
    mvpModules.find((m) => unlockedSet.has(m.id) && !appState.mastery[m.id]?.mastered) ??
    mvpModules.find((m) => m.id === appState.activePatternId) ??
    mvpModules[0];
  const currentGuide = TORAJO_CAST[currentPhaseMod.hostCharacter];
  const masteredCount = mvpModules.filter((m) => appState.mastery[m.id]?.mastered).length;
  const adventurePct = Math.round((unlockedSet.size / mvpModules.length) * 100);

  const handleStartPrimarySession = () => {
    if (!appState.profile.assessmentCompleted && appState.sessions.length === 0) {
      setScreen('assessment');
    } else {
      setForcedPatternId(undefined);
      setSessionRunKey((k) => k + 1);
      setScreen('session');
    }
  };

  const handleRecordAttempt = (
    patternId: SyllablePatternId,
    success: boolean,
    hintLevel: HintLevel,
    errorType?: ErrorProfile,
    unlockedWord?: { wordId: string; readWithoutImage: boolean },
  ) => {
    setAppState((prev) => {
      const currentMastery = prev.mastery[patternId];
      const nextMastery = currentMastery
        ? {
            ...prev.mastery,
            [patternId]: recordPatternAttempt(currentMastery, {
              success,
              hintLevelUsed: hintLevel,
              errorType,
            }),
          }
        : prev.mastery;

      const nextWords = { ...prev.collectedWords };
      if (unlockedWord) {
        const existing = nextWords[unlockedWord.wordId];
        nextWords[unlockedWord.wordId] = {
          wordId: unlockedWord.wordId,
          readWithoutImage: Boolean(existing?.readWithoutImage || unlockedWord.readWithoutImage),
          unlockedAt: existing?.unlockedAt ?? new Date().toISOString(),
        };
      }

      return {
        ...prev,
        mastery: nextMastery,
        collectedWords: nextWords,
      };
    });
  };

  const handleAwardCoins = (amount: number) => {
    setAppState((prev) => ({
      ...prev,
      coins: prev.coins + amount,
    }));
  };

  const handleSessionAchieved = useCallback((summary: SessionSummaryPayload) => {
    setAppState((prev) => {
      const nextUnlock = getNextPatternToUnlock(prev.unlockedPatterns, summary.patternId);
      const nextUnlockedPatterns = nextUnlock
        ? [...prev.unlockedPatterns, nextUnlock]
        : prev.unlockedPatterns;

      return {
        ...prev,
        stars: prev.stars + summary.starsEarned,
        coins: prev.coins + 20,
        unlockedPatterns: nextUnlockedPatterns,
        activePatternId: nextUnlock ?? prev.activePatternId,
        sessions: [
          ...prev.sessions,
          {
            id: `sess-${Date.now()}`,
            ...summary,
            completedAt: new Date().toISOString(),
          },
        ],
      };
    });
  }, []);

  const handleGoToNextPattern = useCallback((nextPatternId: SyllablePatternId) => {
    setForcedPatternId(nextPatternId);
    setSessionRunKey((k) => k + 1);
    setScreen('session');
  }, []);

  const handleGoogleSignIn = async () => {
    setCloudSyncing(true);
    setCloudError(null);
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error(error);
      setCloudError('Login cancelado ou bloqueado pelo navegador.');
      setCloudSyncing(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logOut();
    setFirebaseUser(null);
  };

  const handleSyncNow = async () => {
    if (!firebaseUser) return;
    setCloudSyncing(true);
    setCloudError(null);
    try {
      await saveCloudState(appState);
    } catch {
      setCloudError('Não foi possível salvar na nuvem neste momento.');
    } finally {
      setCloudSyncing(false);
    }
  };

  const handleResetProgress = async () => {
    const fresh = resetLocalAppState();
    setAppState(fresh);
    setSelectedWorld(fresh.profile.favoriteWorld);
    if (firebaseUser) {
      await resetCloudState().catch(() => {});
    }
  };

  return (
    <div className="min-h-screen bg-[#f2f8f5] pb-20">
      {/* Top Bar limpo e intuitivo (3 zonas) */}
      <header className="sticky top-0 z-30 border-b-2 border-emerald-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4">
          <button
            type="button"
            onClick={() => {
              audioEngine.stop();
              setScreen('home');
            }}
            className="text-left text-base font-black tracking-tight text-emerald-700 whitespace-nowrap shrink-0 sm:text-lg"
          >
            Mundo Torajo: Leitura
          </button>

          <nav className="hidden items-center gap-6 text-sm font-bold text-slate-600 md:flex">
            <button
              type="button"
              onClick={() => {
                audioEngine.stop();
                setScreen('home');
              }}
              className={`transition-colors hover:text-emerald-700 whitespace-nowrap shrink-0 ${
                screen === 'home' ? 'font-black text-emerald-700 underline decoration-2 underline-offset-4' : ''
              }`}
            >
              Início
            </button>
            <button
              type="button"
              onClick={() => setScreen('map')}
              className={`transition-colors hover:text-emerald-700 whitespace-nowrap shrink-0 ${
                screen === 'map' ? 'font-black text-emerald-700 underline decoration-2 underline-offset-4' : ''
              }`}
            >
              Aventura
            </button>
            <button
              type="button"
              onClick={() => setScreen('album')}
              className={`transition-colors hover:text-emerald-700 whitespace-nowrap shrink-0 ${
                screen === 'album' ? 'font-black text-emerald-700 underline decoration-2 underline-offset-4' : ''
              }`}
            >
              Conquistas
            </button>
            <button
              type="button"
              onClick={() => setScreen('review')}
              className={`transition-colors hover:text-emerald-700 whitespace-nowrap shrink-0 ${
                screen === 'review' ? 'font-black text-emerald-700 underline decoration-2 underline-offset-4' : ''
              }`}
            >
              Conferência
            </button>
            <button
              type="button"
              onClick={() => setScreen('parents')}
              className={`text-xs font-semibold text-slate-400 transition-colors hover:text-slate-700 whitespace-nowrap shrink-0 ${
                screen === 'parents' ? 'font-bold text-slate-700 underline underline-offset-4' : ''
              }`}
            >
              Área dos Pais
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 rounded-xl border-2 border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-black text-amber-900 tabular-nums">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              <span>{appState.stars}</span>
            </div>
            <div className="hidden items-center gap-1 rounded-xl border-2 border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-black text-emerald-900 tabular-nums sm:flex">
              <Coins className="h-3.5 w-3.5 text-emerald-600" />
              <span>{appState.coins}</span>
            </div>

            <PWAInstallButton />

            {screen !== 'session' ? (
              <button
                type="button"
                onClick={handleStartPrimarySession}
                className="hidden min-h-[40px] items-center gap-1.5 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-4 py-1.5 text-xs font-black text-white transition-all hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2 sm:inline-flex whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Jogar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setScreen('profile')}
                aria-label="Perfil e áudio"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border-2 border-slate-200 border-b-4 bg-slate-50 px-3 text-xs font-extrabold text-slate-700 whitespace-nowrap shrink-0"
              >
                <Settings className="h-4 w-4" />
                Áudio
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl pt-3">
        <OfflineIndicator />

        {screen === 'home' && (
          <div className="space-y-5 p-4">
            {/* Entrada do Mundo de Aventura */}
            <section className="overflow-hidden rounded-3xl border-2 border-emerald-300 bg-white shadow-sm">
              <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
                <div className="relative min-h-[210px] bg-emerald-100 lg:order-2 lg:col-span-6">
                  {!bannerImgErrors[activeWorld.id] ? (
                    <img
                      src={activeWorld.bannerImage}
                      alt={activeWorld.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBannerImgErrors((prev) => ({ ...prev, [activeWorld.id]: true }))
                      }
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className={`flex h-full w-full items-center justify-center p-8 ${activeWorld.accentBgClass}`}
                    >
                      <p className={`text-xl font-black ${activeWorld.accentTextClass}`}>
                        {activeWorld.title}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between p-5 sm:p-8 lg:order-1 lg:col-span-6">
                  <div>
                    <div className="flex items-center gap-3.5">
                      <OfficialCharacterAvatar
                        character={TORAJO_CAST.torajo}
                        sizeClass="h-16 w-16 sm:h-20 sm:w-20"
                        customAssets={customAssets}
                      />
                      <div>
                        <p className="text-xs font-extrabold text-emerald-700">
                          {activeWorld.title} · {equippedItem.title}
                        </p>
                        <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
                          Olá, {appState.profile.nickname}!
                        </h1>
                      </div>
                    </div>

                    <p className="mt-4 text-base font-semibold leading-relaxed text-slate-700">
                      Torajo e a turma estão na trilha esperando você para a fase{' '}
                      <strong className="text-emerald-800">{currentPhaseMod.label}</strong>!
                    </p>

                    {/* Resumo visual de progressão */}
                    <div className="mt-4 rounded-2xl border-2 border-emerald-100 bg-emerald-50/70 p-3.5">
                      <div className="flex items-center justify-between text-xs font-black text-emerald-950">
                        <span>
                          Sua jornada ({masteredCount}/{mvpModules.length} fases dominadas)
                        </span>
                        <span className="tabular-nums">{adventurePct}%</span>
                      </div>
                      <div className="mt-2 h-3.5 w-full overflow-hidden rounded-xl border border-emerald-200 bg-white p-0.5">
                        <div
                          className="h-full rounded-lg bg-gradient-to-r from-emerald-400 to-emerald-500 transition-[width] duration-300"
                          style={{ width: `${adventurePct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Ação principal óbvia */}
                  <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                    <button
                      type="button"
                      onClick={handleStartPrimarySession}
                      className="flex min-h-[60px] flex-1 items-center justify-center gap-2.5 rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-6 py-3.5 text-lg font-black text-white shadow-sm transition-all hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2 whitespace-nowrap"
                    >
                      <Play className="h-6 w-6 fill-current" />
                      CONTINUAR AVENTURA
                    </button>

                    <button
                      type="button"
                      onClick={() => setScreen('map')}
                      className="inline-flex min-h-[56px] items-center justify-center gap-2 rounded-2xl border-2 border-sky-300 border-b-4 bg-sky-50 px-5 py-3 text-sm font-black text-sky-900 hover:bg-sky-100 active:translate-y-0.5 active:border-b-2 whitespace-nowrap"
                    >
                      <Compass className="h-5 w-5" />
                      Mapa de Fases
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Companheiro dando boas-vindas */}
            <CharacterCompanion
              worldId={selectedWorld}
              characterId={selectedWorld === 'universo-torajo' ? homeCompanionChar : currentGuide.id}
              customAssets={customAssets}
              message={homeCompanionMessage}
            />

            {/* Amigos da Aventura com ilustrações visuais */}
            <TorajoCastShowcase
              customAssets={customAssets}
              activeCharacterId={homeCompanionChar}
              onSelectCharacterSpeak={(char) => {
                setHomeCompanionChar(char.id);
                setHomeCompanionMessage(char.catchphrase);
              }}
            />

            {/* Botões grandes estilo jogo para explorar */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => setScreen('map')}
                className="flex min-h-[92px] flex-col items-start justify-between rounded-3xl border-2 border-emerald-200 border-b-4 bg-white p-4 text-left transition-all hover:border-emerald-400 hover:bg-emerald-50/40 active:translate-y-0.5 active:border-b-2"
              >
                <Compass className="h-6 w-6 text-emerald-600" />
                <div>
                  <span className="block text-base font-black text-slate-900">Mapa de Fases</span>
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    {unlockedSet.size}/{mvpModules.length} liberadas
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScreen('album')}
                className="flex min-h-[92px] flex-col items-start justify-between rounded-3xl border-2 border-amber-200 border-b-4 bg-white p-4 text-left transition-all hover:border-amber-400 hover:bg-amber-50/40 active:translate-y-0.5 active:border-b-2"
              >
                <Trophy className="h-6 w-6 text-amber-500" />
                <div>
                  <span className="block text-base font-black text-slate-900">Conquistas</span>
                  <span className="text-xs font-bold text-slate-500 tabular-nums">
                    {appState.stars} estrelas · {appState.coins} moedas
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScreen('worlds')}
                className="flex min-h-[92px] flex-col items-start justify-between rounded-3xl border-2 border-sky-200 border-b-4 bg-white p-4 text-left transition-all hover:border-sky-400 hover:bg-sky-50/40 active:translate-y-0.5 active:border-b-2"
              >
                <Globe className="h-6 w-6 text-sky-600" />
                <div>
                  <span className="block text-base font-black text-slate-900">Mundos</span>
                  <span className="text-xs font-bold text-slate-500">4 cenários</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScreen('profile')}
                className="flex min-h-[92px] flex-col items-start justify-between rounded-3xl border-2 border-indigo-200 border-b-4 bg-white p-4 text-left transition-all hover:border-indigo-400 hover:bg-indigo-50/40 active:translate-y-0.5 active:border-b-2"
              >
                <Volume2 className="h-6 w-6 text-indigo-600" />
                <div>
                  <span className="block text-base font-black text-slate-900">Meu Perfil</span>
                  <span className="text-xs font-bold text-slate-500">Nome e voz</span>
                </div>
              </button>
            </div>
          </div>
        )}

        {screen === 'worlds' && (
          <div className="space-y-6 p-4">
            <div className="rounded-3xl border-2 border-sky-200 bg-white p-6 shadow-sm">
              <h1 className="text-2xl font-black text-slate-900 sm:text-3xl">
                Escolha o Mundo da Aventura
              </h1>
              <p className="mt-1 text-sm font-medium text-slate-600">
                Todos os mundos compartilham suas estrelas, moedas e fases desbloqueadas.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {Object.values(WORLDS).map((w) => {
                const isSelected = w.id === selectedWorld;
                const displayImg =
                  w.id === 'universo-torajo' ? VERADE_PLAZA_BANNER : w.bannerImage;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => {
                      setSelectedWorld(w.id);
                      setAppState((prev) => ({
                        ...prev,
                        profile: { ...prev.profile, favoriteWorld: w.id },
                      }));
                      setScreen('home');
                    }}
                    className={`flex flex-col overflow-hidden rounded-3xl border-2 border-b-4 bg-white text-left shadow-sm transition-all active:translate-y-0.5 active:border-b-2 ${
                      isSelected
                        ? 'border-emerald-500 ring-2 ring-emerald-400/30'
                        : 'border-slate-200 hover:border-sky-300'
                    }`}
                  >
                    <div className="h-44 w-full overflow-hidden bg-slate-100">
                      {!bannerImgErrors[w.id + '-card'] ? (
                        <img
                          src={displayImg}
                          alt={w.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBannerImgErrors((prev) => ({
                              ...prev,
                              [w.id + '-card']: true,
                            }))
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className={`h-full w-full ${w.accentBgClass}`} />
                      )}
                    </div>
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-lg font-black text-slate-900">{w.title}</h2>
                        {isSelected && (
                          <span className="text-xs font-black text-emerald-700">Ativo</span>
                        )}
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-700">{w.subtitle}</p>
                      <p className="mt-2 text-xs font-medium leading-relaxed text-slate-600">
                        {w.everydayStoryIntro}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {screen === 'profile' && (
          <div className="mx-auto max-w-lg p-4">
            <div className="space-y-5 rounded-3xl border-2 border-indigo-200 bg-white p-6 shadow-sm">
              <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900">
                <UserIcon className="h-6 w-6 text-indigo-600" /> Perfil e Áudio
              </h1>

              <div>
                <label htmlFor="child-nickname" className="block text-sm font-bold text-slate-700">
                  Como você gosta de ser chamada?
                </label>
                <input
                  id="child-nickname"
                  type="text"
                  maxLength={25}
                  value={appState.profile.nickname}
                  onChange={(e) =>
                    setAppState((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, nickname: e.target.value || 'Amiga' },
                    }))
                  }
                  className="mt-1.5 min-h-[48px] w-full rounded-2xl border-2 border-slate-300 px-4 text-base font-bold text-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="audio-volume"
                  className="flex items-center justify-between text-sm font-bold text-slate-700"
                >
                  <span className="flex items-center gap-1.5">
                    <Volume2 className="h-4 w-4" /> Volume da voz
                  </span>
                  <span className="tabular-nums">
                    {Math.round(appState.profile.audioVolume * 100)}%
                  </span>
                </label>
                <input
                  id="audio-volume"
                  type="range"
                  min={0.2}
                  max={1}
                  step={0.05}
                  value={appState.profile.audioVolume}
                  onChange={(e) =>
                    setAppState((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, audioVolume: Number(e.target.value) },
                    }))
                  }
                  className="mt-2 h-3 w-full cursor-pointer accent-emerald-600"
                />
              </div>

              <div>
                <label
                  htmlFor="audio-rate"
                  className="flex items-center justify-between text-sm font-bold text-slate-700"
                >
                  <span>Velocidade da pronúncia</span>
                  <span className="tabular-nums">{appState.profile.audioRate.toFixed(2)}x</span>
                </label>
                <input
                  id="audio-rate"
                  type="range"
                  min={0.6}
                  max={1.05}
                  step={0.05}
                  value={appState.profile.audioRate}
                  onChange={(e) =>
                    setAppState((prev) => ({
                      ...prev,
                      profile: { ...prev.profile, audioRate: Number(e.target.value) },
                    }))
                  }
                  className="mt-2 h-3 w-full cursor-pointer accent-emerald-600"
                />
              </div>

              <button
                type="button"
                onClick={() =>
                  audioEngine.speakWithCharacterVoice({
                    characterId: 'torajo',
                    text: `Olá ${appState.profile.nickname}! Vamos ler juntas no Mundo Torajo.`,
                    context: 'greeting',
                    voiceConfig: { interrupt: true },
                  })
                }
                className="min-h-[50px] w-full rounded-2xl border-b-4 border-emerald-700 bg-emerald-500 px-4 py-2.5 text-sm font-black text-white hover:bg-emerald-600 active:translate-y-0.5 active:border-b-2"
              >
                Testar voz do Torajo em Português
              </button>

              <button
                type="button"
                onClick={() => setScreen('review')}
                className="min-h-[48px] w-full rounded-2xl border-2 border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-extrabold text-indigo-900 hover:bg-indigo-100"
              >
                Abrir Conferência de Pronúncia
              </button>

              <button
                type="button"
                onClick={() => setScreen('assessment')}
                className="min-h-[48px] w-full rounded-2xl border-2 border-sky-200 bg-sky-50 px-4 py-2 text-sm font-extrabold text-sky-900 hover:bg-sky-100"
              >
                Refazer descoberta inicial (6 perguntas)
              </button>
            </div>
          </div>
        )}

        {screen === 'assessment' && (
          <AssessmentFlow
            worldId={selectedWorld}
            customAssets={customAssets}
            onComplete={(recommendedPattern) => {
              setAppState((prev) => ({
                ...prev,
                activePatternId: recommendedPattern,
                unlockedPatterns: Array.from(
                  new Set([...prev.unlockedPatterns, ...getPatternsUpTo(recommendedPattern)]),
                ),
                profile: { ...prev.profile, assessmentCompleted: true },
              }));
              setForcedPatternId(recommendedPattern);
              setSessionRunKey((k) => k + 1);
              setScreen('session');
            }}
            onSkip={() => {
              setAppState((prev) => ({
                ...prev,
                profile: { ...prev.profile, assessmentCompleted: true },
              }));
              setSessionRunKey((k) => k + 1);
              setScreen('session');
            }}
          />
        )}

        {screen === 'session' && (
          <SessionRunner
            key={sessionRunKey}
            appState={appState}
            worldId={selectedWorld}
            forcedPatternId={forcedPatternId}
            customAssets={customAssets}
            onRecordAttempt={handleRecordAttempt}
            onAwardCoins={handleAwardCoins}
            onSessionAchieved={handleSessionAchieved}
            onGoToNextPattern={handleGoToNextPattern}
            onGoToAlbum={() => {
              setForcedPatternId(undefined);
              setScreen('album');
            }}
            onPauseExit={() => setScreen('home')}
          />
        )}

        {screen === 'map' && (
          <AdventureMap
            appState={appState}
            customAssets={customAssets}
            onStartPattern={(pid) => {
              setForcedPatternId(pid);
              setSessionRunKey((k) => k + 1);
              setScreen('session');
            }}
          />
        )}

        {screen === 'review' && (
          <PronunciationReview
            customAssets={customAssets}
            onAssetsChanged={() => setCustomAssets(getCustomCharacterAssets())}
          />
        )}

        {screen === 'album' && (
          <RewardsAlbum
            appState={appState}
            customAssets={customAssets}
            onChangeBadgeColor={(color) =>
              setAppState((prev) => ({
                ...prev,
                profile: { ...prev.profile, avatarBadgeColor: color },
              }))
            }
            onClaimMission={(missionId, rewardCoins) =>
              setAppState((prev) => {
                if (prev.claimedMissions.includes(missionId)) return prev;
                return {
                  ...prev,
                  coins: prev.coins + rewardCoins,
                  claimedMissions: [...prev.claimedMissions, missionId],
                };
              })
            }
            onBuyShopItem={(itemId, cost) =>
              setAppState((prev) => {
                if (prev.ownedShopItems.includes(itemId) || prev.coins < cost) return prev;
                return {
                  ...prev,
                  coins: prev.coins - cost,
                  ownedShopItems: [...prev.ownedShopItems, itemId],
                  equippedShopItemId: itemId,
                };
              })
            }
            onEquipShopItem={(itemId) =>
              setAppState((prev) => ({
                ...prev,
                equippedShopItemId: itemId,
              }))
            }
          />
        )}

        {screen === 'parents' && (
          <ParentDashboard
            appState={appState}
            customAssets={customAssets}
            onAssetsChanged={() => setCustomAssets(getCustomCharacterAssets())}
            onUnlockAllPatterns={() =>
              setAppState((prev) => ({
                ...prev,
                unlockedPatterns: [...MVP_PATTERNS],
              }))
            }
            guardianEmail={firebaseUser?.email ?? null}
            cloudSyncing={cloudSyncing}
            cloudError={cloudError}
            onGoogleSignIn={handleGoogleSignIn}
            onGoogleSignOut={handleGoogleSignOut}
            onSyncNow={handleSyncNow}
            onResetProgress={handleResetProgress}
          />
        )}
      </main>

      {/* Navegação inferior infantil simplificada + conferência + área dos pais */}
      {screen !== 'session' && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 border-t-2 border-emerald-200/80 bg-white/95 backdrop-blur-md md:hidden">
          <div className="mx-auto grid h-14 max-w-xl grid-cols-5">
            <button
              type="button"
              onClick={() => setScreen('home')}
              className={`flex min-h-[44px] flex-col items-center justify-center text-[11px] font-black ${
                screen === 'home' ? 'text-emerald-600' : 'text-slate-600'
              }`}
            >
              <Home className="h-5 w-5" />
              <span>Início</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen('map')}
              className={`flex min-h-[44px] flex-col items-center justify-center text-[11px] font-black ${
                screen === 'map' ? 'text-emerald-600' : 'text-slate-600'
              }`}
            >
              <Compass className="h-5 w-5" />
              <span>Aventura</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen('album')}
              className={`flex min-h-[44px] flex-col items-center justify-center text-[11px] font-black ${
                screen === 'album' ? 'text-amber-600' : 'text-slate-600'
              }`}
            >
              <Trophy className="h-5 w-5" />
              <span>Conquistas</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen('review')}
              className={`flex min-h-[44px] flex-col items-center justify-center text-[11px] font-black ${
                screen === 'review' ? 'text-sky-600' : 'text-slate-600'
              }`}
            >
              <AudioLines className="h-5 w-5" />
              <span>Áudios</span>
            </button>
            <button
              type="button"
              onClick={() => setScreen('parents')}
              className={`flex min-h-[44px] flex-col items-center justify-center text-[10px] font-semibold ${
                screen === 'parents' ? 'text-slate-700' : 'text-slate-400'
              }`}
            >
              <Lock className="h-4 w-4" />
              <span>Pais</span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}

export default App;
