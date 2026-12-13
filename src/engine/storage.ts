import { auth, authFetch } from '../lib/firebase.ts';
import type { AppState } from '../types/pedagogy.ts';
import { createInitialMastery } from './adaptiveEngine.ts';

const STORAGE_KEY = 'torajo_aventura_leitura_v1';

export function getDefaultAppState(): AppState {
  return {
    profile: {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'local-child-1',
      nickname: 'Pequena Leitora',
      ageYears: 7,
      favoriteWorld: 'universo-torajo',
      avatarBadgeColor: '#16a34a',
      assessmentCompleted: false,
      audioVolume: 0.95,
      audioRate: 0.85,
    },
    mastery: createInitialMastery(),
    collectedWords: {},
    unlockedMedals: [],
    unlockedPatterns: ['VOGAIS'],
    stars: 0,
    coins: 30,
    ownedShopItems: ['item-claquete'],
    equippedShopItemId: 'item-claquete',
    claimedMissions: [],
    sessions: [],
    activePatternId: 'VOGAIS',
    albumStars: 0,
    ownedAccessories: [],
    equippedAccessoryId: null,
    trailProgress: {},
    redesignMigrated: true,
    lastMinigameOrder: [],
    minigameDemosSeen: [],
    recentSessionItems: [],
    errorItems: [],
    lastSavedAt: new Date().toISOString(),
  };
}

function migrateUnlockedPatterns(saved: unknown): AppState['unlockedPatterns'] {
  const list = Array.isArray(saved) ? (saved as AppState['unlockedPatterns']) : [];
  const result = new Set<AppState['unlockedPatterns'][number]>(['VOGAIS', ...list]);
  if (list.some((p) => p !== 'VOGAIS' && p !== 'MLV')) result.add('MLV');
  return Array.from(result);
}

export function loadAppState(): AppState {
  if (typeof window === 'undefined') return getDefaultAppState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultAppState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const defaults = getDefaultAppState();
    // Migração do redesenho mobile: moedas, medalhas e missões viram
    // estrelas do Álbum sem perda — 1 moeda = 1 estrela, medalha = 10,
    // missão resgatada = 5, somadas às estrelas já ganhas. Itens da antiga
    // lojinha continuam guardados em ownedShopItems. Roda uma única vez.
    const redesignMigrated = Boolean(parsed.redesignMigrated);
    const migratedAlbumStars = redesignMigrated
      ? typeof parsed.albumStars === 'number'
        ? parsed.albumStars
        : 0
      : (parsed.stars ?? 0) +
        (parsed.coins ?? 0) +
        (Array.isArray(parsed.unlockedMedals) ? parsed.unlockedMedals.length * 10 : 0) +
        (Array.isArray(parsed.claimedMissions) ? parsed.claimedMissions.length * 5 : 0);
    return {
      ...defaults,
      ...parsed,
      profile: {
        ...defaults.profile,
        ...(parsed.profile || {}),
      },
      mastery: {
        ...createInitialMastery(),
        ...(parsed.mastery || {}),
      },
      // Migração etapa 1: mantém tudo que já estava desbloqueado e acrescenta
      // as novas fases iniciais. Quem já tinha NH+ também ganha MLV.
      unlockedPatterns: migrateUnlockedPatterns(parsed.unlockedPatterns),
      coins: typeof parsed.coins === 'number' ? parsed.coins : 30,
      ownedShopItems:
        Array.isArray(parsed.ownedShopItems) && parsed.ownedShopItems.length > 0
          ? parsed.ownedShopItems
          : ['item-claquete'],
      equippedShopItemId: parsed.equippedShopItemId || 'item-claquete',
      claimedMissions: Array.isArray(parsed.claimedMissions) ? parsed.claimedMissions : [],
      albumStars: migratedAlbumStars,
      ownedAccessories: Array.isArray(parsed.ownedAccessories) ? parsed.ownedAccessories : [],
      equippedAccessoryId: parsed.equippedAccessoryId ?? null,
      trailProgress:
        parsed.trailProgress && typeof parsed.trailProgress === 'object'
          ? parsed.trailProgress
          : {},
      redesignMigrated: true,
      lastMinigameOrder: Array.isArray(parsed.lastMinigameOrder)
        ? parsed.lastMinigameOrder
        : [],
      minigameDemosSeen: Array.isArray(parsed.minigameDemosSeen)
        ? parsed.minigameDemosSeen
        : [],
      recentSessionItems: Array.isArray(parsed.recentSessionItems)
        ? parsed.recentSessionItems.slice(-3)
        : [],
      errorItems: Array.isArray(parsed.errorItems) ? parsed.errorItems : [],
    };
  } catch {
    return getDefaultAppState();
  }
}

export function saveAppState(state: AppState): AppState {
  const updated: AppState = {
    ...state,
    lastSavedAt: new Date().toISOString(),
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }
  return updated;
}

export function resetLocalAppState(): AppState {
  const fresh = getDefaultAppState();
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  }
  return fresh;
}

export async function fetchCloudState(): Promise<Partial<AppState> | null> {
  if (!auth.currentUser) return null;
  const response = await authFetch('/api/state');
  if (!response.ok) {
    throw new Error('Falha ao carregar progresso da nuvem');
  }
  const data = (await response.json()) as { state: Partial<AppState> | null };
  return data.state;
}

export async function saveCloudState(state: AppState): Promise<{ savedAt: string } | null> {
  if (!auth.currentUser) return null;
  const response = await authFetch('/api/state', {
    method: 'PUT',
    body: JSON.stringify({ state }),
  });
  if (!response.ok) {
    throw new Error('Falha ao salvar progresso na nuvem');
  }
  return (await response.json()) as { savedAt: string };
}

export async function resetCloudState(): Promise<void> {
  if (!auth.currentUser) return;
  const response = await authFetch('/api/state', {
    method: 'DELETE',
  });
  if (!response.ok) {
    throw new Error('Falha ao limpar dados na nuvem');
  }
}
