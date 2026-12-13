import { onAuthStateChanged, type User } from 'firebase/auth';
import { Home, Volume2 } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { AssessmentFlow } from './components/AssessmentFlow.tsx';
import {
  ChildAlbum,
  ChildHome,
  ParentGate,
  WorldMap,
  WorldTrail,
  stopsCompleted,
  worldUnlocked,
} from './components/ChildScreens.tsx';
import { Etapa1Session } from './components/Etapa1Session.tsx';
import { Mundo1Session } from './components/Mundo1Session.tsx';
import { GravarSons } from './components/GravarSons.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton.tsx';
import { ParentDashboard } from './components/ParentDashboard.tsx';
import { PronunciationReview } from './components/PronunciationReview.tsx';
import { SessionRunner, type SessionSummaryPayload } from './components/SessionRunner.tsx';
import { getCustomCharacterAssets } from './data/assets.ts';
import { REDESIGN_WORLDS, type RedesignWorld } from './data/redesign.ts';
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

/**
 * Redesenho mobile — somente estas telas:
 * Início, Mapa dos mundos, Trilha, Jogo, Álbum e Área dos Pais.
 * Sem barra de navegação inferior; perfil/áudios/sincronização vivem
 * atrás do cadeado dos pais (segurar 3s + conta).
 */
type Screen = 'home' | 'map' | 'trail' | 'game' | 'album' | 'parents-gate' | 'parents';
type ParentsTab = 'gravar' | 'perfil' | 'audios' | 'relatorios';

export function App() {
  const [appState, setAppState] = useState<AppState>(() => loadAppState());
  const [screen, setScreen] = useState<Screen>('home');
  const [parentsTab, setParentsTab] = useState<ParentsTab>('gravar');
  const [selectedWorld, setSelectedWorld] = useState<WorldId>('universo-torajo');
  const [forcedPatternId, setForcedPatternId] = useState<SyllablePatternId | undefined>(undefined);
  const [selectedStop, setSelectedStop] = useState(0);
  const [sessionRunKey, setSessionRunKey] = useState(0);
  const [needsAssessment, setNeedsAssessment] = useState(false);
  const [customAssets, setCustomAssets] = useState<Partial<Record<TorajoCharacterId, string>>>(() =>
    getCustomCharacterAssets(),
  );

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
          profile: { ...prev.profile, ...cloud.profile },
          mastery: { ...prev.mastery, ...(cloud.mastery || {}) },
          collectedWords: { ...prev.collectedWords, ...(cloud.collectedWords || {}) },
          unlockedPatterns:
            cloud.unlockedPatterns && cloud.unlockedPatterns.length > prev.unlockedPatterns.length
              ? cloud.unlockedPatterns
              : prev.unlockedPatterns,
          stars: Math.max(prev.stars, cloud.stars ?? 0),
          coins: Math.max(prev.coins, cloud.coins ?? 30),
          albumStars: Math.max(prev.albumStars ?? 0, cloud.albumStars ?? 0),
          ownedAccessories: Array.from(
            new Set([...(prev.ownedAccessories || []), ...(cloud.ownedAccessories || [])]),
          ),
          equippedAccessoryId: prev.equippedAccessoryId ?? cloud.equippedAccessoryId ?? null,
          trailProgress: { ...(cloud.trailProgress || {}), ...(prev.trailProgress || {}) },
          redesignMigrated: true,
          lastMinigameOrder: prev.lastMinigameOrder ?? cloud.lastMinigameOrder ?? [],
          minigameDemosSeen: Array.from(
            new Set([...(prev.minigameDemosSeen || []), ...(cloud.minigameDemosSeen || [])]),
          ),
          recentSessionItems:
            (prev.recentSessionItems?.length ?? 0) >= (cloud.recentSessionItems?.length ?? 0)
              ? prev.recentSessionItems ?? []
              : cloud.recentSessionItems ?? [],
          errorItems: Array.from(
            new Set([...(prev.errorItems || []), ...(cloud.errorItems || [])]),
          ),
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
      if (user) syncDownOrUp(user, loadAppState());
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

  const currentWorld: RedesignWorld =
    REDESIGN_WORLDS.find((w) => worldUnlocked(w, appState) && stopsCompleted(w, appState) < 8) ??
    REDESIGN_WORLDS[0];
  const trailWorld = REDESIGN_WORLDS.find((w) => w.id === selectedWorld) ?? REDESIGN_WORLDS[0];

  const startGame = (world: RedesignWorld, stopIndex?: number) => {
    setSelectedWorld(world.id);
    setSelectedStop(
      stopIndex ?? Math.min(7, stopsCompleted(world, appState)),
    );
    const pattern = world.stops[0]?.patternId;
    setForcedPatternId(pattern);
    setNeedsAssessment(
      !appState.profile.assessmentCompleted && appState.sessions.length === 0 && world.order === 1,
    );
    setSessionRunKey((k) => k + 1);
    setScreen('game');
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
      return { ...prev, mastery: nextMastery, collectedWords: nextWords };
    });
  };

  const handleSessionAchieved = useCallback((summary: SessionSummaryPayload) => {
    setAppState((prev) => {
      // Próximo padrão/mundo só libera com domínio (dias diferentes).
      const mastered = Boolean(prev.mastery[summary.patternId]?.mastered);
      const nextUnlock = mastered
        ? getNextPatternToUnlock(prev.unlockedPatterns, summary.patternId)
        : null;
      // Próxima parada só com pelo menos 80% de acertos sem ajuda.
      const world =
        REDESIGN_WORLDS.find((w) => w.id === summary.worldId) ??
        REDESIGN_WORLDS.find((w) => w.stops[0]?.patternId === summary.patternId);
      const trailProgress = { ...(prev.trailProgress || {}) };
      if (world && (summary.independentRatio ?? 0) >= 0.8) {
        trailProgress[world.id] =
          summary.stopIndex !== undefined
            ? Math.max(trailProgress[world.id] ?? 0, Math.min(8, summary.stopIndex + 1))
            : Math.min(8, (trailProgress[world.id] ?? 0) + 1);
      }
      // Itens errados voltam; itens acertados saem da lista de erros.
      const sessionItems = summary.sessionItemIds ?? [];
      const errorItems = Array.from(
        new Set([
          ...(prev.errorItems || []).filter((id) => !sessionItems.includes(id)),
          ...(summary.errorItemIds ?? []),
        ]),
      );
      return {
        ...prev,
        stars: prev.stars + summary.starsEarned,
        albumStars: (prev.albumStars ?? 0) + summary.starsEarned,
        coins: prev.coins + 20,
        unlockedPatterns: nextUnlock
          ? [...prev.unlockedPatterns, nextUnlock]
          : prev.unlockedPatterns,
        activePatternId: nextUnlock ?? prev.activePatternId,
        trailProgress,
        lastMinigameOrder: summary.minigameOrder ?? prev.lastMinigameOrder ?? [],
        recentSessionItems: sessionItems.length
          ? [...(prev.recentSessionItems || []), sessionItems].slice(-3)
          : prev.recentSessionItems ?? [],
        errorItems,
        sessions: [
          ...prev.sessions,
          { id: `sess-${Date.now()}`, ...summary, completedAt: new Date().toISOString() },
        ],
      };
    });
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

  const exitToHome = () => {
    audioEngine.stop();
    setScreen('home');
  };

  const isEtapa1Pattern =
    forcedPatternId === 'VOGAIS' ||
    forcedPatternId === 'MLV' ||
    (!forcedPatternId &&
      (appState.activePatternId === 'VOGAIS' || appState.activePatternId === 'MLV'));

  return (
    <div className="min-h-[100dvh] bg-emerald-50">
      <OfflineIndicator />

      {screen === 'home' && (
        <ChildHome
          state={appState}
          customAssets={customAssets}
          onPlay={() => startGame(currentWorld)}
          onMap={() => setScreen('map')}
          onAlbum={() => setScreen('album')}
          onParents={() => setScreen('parents-gate')}
        />
      )}

      {screen === 'map' && (
        <WorldMap
          state={appState}
          onBack={exitToHome}
          onOpenWorld={(world) => {
            setSelectedWorld(world.id);
            setScreen('trail');
          }}
        />
      )}

      {screen === 'trail' && (
        <WorldTrail
          state={appState}
          world={trailWorld}
          customAssets={customAssets}
          onBack={() => setScreen('map')}
          onPlayStop={startGame}
        />
      )}

      {screen === 'album' && (
        <ChildAlbum
          state={appState}
          customAssets={customAssets}
          onBack={exitToHome}
          onBuyAccessory={(id, cost) =>
            setAppState((prev) => {
              if ((prev.ownedAccessories ?? []).includes(id) || (prev.albumStars ?? 0) < cost) {
                return prev;
              }
              return {
                ...prev,
                albumStars: (prev.albumStars ?? 0) - cost,
                ownedAccessories: [...(prev.ownedAccessories ?? []), id],
                equippedAccessoryId: id,
              };
            })
          }
          onEquipAccessory={(id) =>
            setAppState((prev) => ({ ...prev, equippedAccessoryId: id }))
          }
        />
      )}

      {screen === 'game' && (
        <div className="relative mx-auto h-[100dvh] w-full max-w-md overflow-hidden bg-emerald-50 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
          {needsAssessment ? (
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
                setNeedsAssessment(false);
                setSessionRunKey((k) => k + 1);
              }}
              onSkip={() => {
                setAppState((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, assessmentCompleted: true },
                }));
                setNeedsAssessment(false);
                setSessionRunKey((k) => k + 1);
              }}
            />
          ) : selectedWorld === 'universo-torajo' ? (
            <Mundo1Session
              key={sessionRunKey}
              stopIndex={selectedStop}
              customAssets={customAssets}
              lastMinigameOrder={appState.lastMinigameOrder ?? []}
              minigameDemosSeen={appState.minigameDemosSeen ?? []}
              recentSessionItems={appState.recentSessionItems ?? []}
              errorItems={appState.errorItems ?? []}
              onRecordAttempt={handleRecordAttempt}
              onSessionAchieved={handleSessionAchieved}
              onDemoSeen={(game) =>
                setAppState((prev) => ({
                  ...prev,
                  minigameDemosSeen: Array.from(
                    new Set([...(prev.minigameDemosSeen || []), game]),
                  ),
                }))
              }
              onReplay={() => setSessionRunKey((k) => k + 1)}
              onPauseExit={() => {
                audioEngine.stop();
                setScreen('trail');
              }}
            />
          ) : isEtapa1Pattern ? (
            <Etapa1Session
              key={sessionRunKey}
              patternId={forcedPatternId ?? appState.activePatternId}
              worldId={selectedWorld}
              customAssets={customAssets}
              onRecordAttempt={handleRecordAttempt}
              onSessionAchieved={handleSessionAchieved}
              onPauseExit={exitToHome}
            />
          ) : (
            <SessionRunner
              key={sessionRunKey}
              appState={appState}
              worldId={selectedWorld}
              forcedPatternId={forcedPatternId}
              customAssets={customAssets}
              onRecordAttempt={handleRecordAttempt}
              onAwardCoins={(amount) =>
                setAppState((prev) => ({ ...prev, coins: prev.coins + amount }))
              }
              onSessionAchieved={handleSessionAchieved}
              onGoToNextPattern={(nextPatternId) => {
                setForcedPatternId(nextPatternId);
                setSessionRunKey((k) => k + 1);
              }}
              onGoToAlbum={() => setScreen('album')}
              onPauseExit={exitToHome}
            />
          )}
        </div>
      )}

      {screen === 'parents-gate' && (
        <ParentGate onPass={() => setScreen('parents')} onCancel={exitToHome} />
      )}

      {screen === 'parents' && (
        <div className="mx-auto min-h-[100dvh] w-full max-w-3xl bg-slate-50 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-black text-slate-900">Área dos Pais</h1>
            <button
              type="button"
              onClick={exitToHome}
              aria-label="Voltar ao início"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-slate-700 shadow-sm"
            >
              <Home className="h-8 w-8" />
            </button>
          </div>

          <nav className="mt-3 flex flex-wrap gap-2" aria-label="Seções da Área dos Pais">
            {(
              [
                ['gravar', 'Gravar sons'],
                ['perfil', 'Perfil e áudio'],
                ['audios', 'Áudios e conferência'],
                ['relatorios', 'Relatórios e sincronização'],
              ] as [ParentsTab, string][]
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setParentsTab(tab)}
                className={`min-h-[52px] rounded-2xl px-4 text-sm font-extrabold ${
                  parentsTab === tab
                    ? 'bg-emerald-500 text-white'
                    : 'border-2 border-slate-200 bg-white text-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="mt-4 space-y-5">
            {parentsTab === 'gravar' && <GravarSons />}

            {parentsTab === 'perfil' && (
              <section className="space-y-5 rounded-3xl border-2 border-indigo-200 bg-white p-6 shadow-sm">
                <div>
                  <label htmlFor="child-nickname" className="block text-sm font-bold text-slate-700">
                    Como ela gosta de ser chamada?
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
                    className="mt-1.5 min-h-[52px] w-full rounded-2xl border-2 border-slate-300 px-4 text-base font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="audio-volume" className="flex items-center justify-between text-sm font-bold text-slate-700">
                    <span className="flex items-center gap-1.5">
                      <Volume2 className="h-4 w-4" /> Volume da voz
                    </span>
                    <span className="tabular-nums">{Math.round(appState.profile.audioVolume * 100)}%</span>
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
                  <label htmlFor="audio-rate" className="flex items-center justify-between text-sm font-bold text-slate-700">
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
                <div className="flex items-center justify-between gap-3">
                  <PWAInstallButton />
                  <button
                    type="button"
                    onClick={() => {
                      setNeedsAssessment(true);
                      setScreen('game');
                    }}
                    className="min-h-[52px] rounded-2xl border-2 border-sky-200 bg-sky-50 px-4 text-sm font-extrabold text-sky-900"
                  >
                    Refazer verificação inicial
                  </button>
                </div>
              </section>
            )}

            {parentsTab === 'audios' && (
              <PronunciationReview
                customAssets={customAssets}
                onAssetsChanged={() => setCustomAssets(getCustomCharacterAssets())}
              />
            )}

            {parentsTab === 'relatorios' && (
              <ParentDashboard
                appState={appState}
                customAssets={customAssets}
                onAssetsChanged={() => setCustomAssets(getCustomCharacterAssets())}
                onUnlockAllPatterns={() =>
                  setAppState((prev) => ({ ...prev, unlockedPatterns: [...MVP_PATTERNS] }))
                }
                guardianEmail={firebaseUser?.email ?? null}
                cloudSyncing={cloudSyncing}
                cloudError={cloudError}
                onGoogleSignIn={handleGoogleSignIn}
                onGoogleSignOut={async () => {
                  await logOut();
                  setFirebaseUser(null);
                }}
                onSyncNow={async () => {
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
                }}
                onResetProgress={async () => {
                  const fresh = resetLocalAppState();
                  setAppState(fresh);
                  setSelectedWorld('universo-torajo');
                  if (firebaseUser) await resetCloudState().catch(() => {});
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
