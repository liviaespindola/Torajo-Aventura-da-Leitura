import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  childProfiles,
  collectedWords,
  learningSessions,
  patternMastery,
  users,
} from './schema.ts';
import type {
  AppState,
  CollectedWordEntry,
  PatternMastery,
  SessionRecord,
  SyllablePatternId,
  WorldId,
} from '../types/pedagogy.ts';

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db
      .insert(users)
      .values({ uid, email })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getChildStateForUid(uid: string): Promise<Partial<AppState> | null> {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (userRows.length === 0) return null;

    const profileRows = await db
      .select()
      .from(childProfiles)
      .where(eq(childProfiles.userId, userRows[0].id))
      .limit(1);

    if (profileRows.length === 0) return null;

    const cp = profileRows[0];
    const [masteryRows, wordRows, sessionRows] = await Promise.all([
      db.select().from(patternMastery).where(eq(patternMastery.childId, cp.id)),
      db.select().from(collectedWords).where(eq(collectedWords.childId, cp.id)),
      db.select().from(learningSessions).where(eq(learningSessions.childId, cp.id)),
    ]);

    const masteryMap: Record<string, PatternMastery> = {};
    for (const row of masteryRows) {
      masteryMap[row.patternId] = {
        patternId: row.patternId as SyllablePatternId,
        attempts: row.attempts,
        correctAttempts: row.correctAttempts,
        independentCorrect: row.independentCorrect,
        consecutiveErrors: row.consecutiveErrors,
        hintsUsed: row.hintsUsed,
        errorCounts: row.errorCounts,
        mastered: row.mastered,
        nextReviewAt: row.nextReviewAt.toISOString(),
        lastPracticedAt: row.lastPracticedAt?.toISOString(),
      };
    }

    const wordsMap: Record<string, CollectedWordEntry> = {};
    for (const row of wordRows) {
      wordsMap[row.wordId] = {
        wordId: row.wordId,
        readWithoutImage: row.readWithoutImage,
        unlockedAt: row.unlockedAt.toISOString(),
      };
    }

    const sessions: SessionRecord[] = sessionRows
      .map((s) => ({
        id: s.clientSessionId,
        worldId: s.worldId as WorldId,
        patternId: s.patternId as SyllablePatternId,
        durationSeconds: s.durationSeconds,
        wordsCompleted: s.wordsCompleted,
        starsEarned: s.starsEarned,
        coinsEarned: s.coinsEarned,
        completedAt: s.completedAt.toISOString(),
      }))
      .sort((a, b) => a.completedAt.localeCompare(b.completedAt));

    return {
      profile: {
        id: String(cp.id),
        nickname: cp.nickname,
        ageYears: cp.ageYears,
        favoriteWorld: cp.favoriteWorld as WorldId,
        avatarBadgeColor: cp.avatarBadgeColor,
        assessmentCompleted: cp.assessmentCompleted,
        audioVolume: cp.audioVolumePercent / 100,
        audioRate: cp.audioRatePercent / 100,
      },
      mastery: masteryMap,
      collectedWords: wordsMap,
      unlockedMedals: cp.unlockedMedals,
      unlockedPatterns: (cp.unlockedPatterns as SyllablePatternId[]) ?? ['NH'],
      stars: cp.stars,
      coins: cp.coins,
      ownedShopItems: cp.ownedShopItems ?? ['item-claquete'],
      equippedShopItemId: cp.equippedShopItemId ?? 'item-claquete',
      claimedMissions: cp.claimedMissions ?? [],
      sessions,
      activePatternId: cp.activePatternId as SyllablePatternId,
      lastSavedAt: cp.updatedAt.toISOString(),
    };
  } catch (error) {
    console.error('Database state read failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function saveChildStateForUid(uid: string, email: string, state: AppState) {
  try {
    const user = await getOrCreateUser(uid, email);

    const safeNickname =
      String(state.profile.nickname || 'Pequena Leitora').trim().slice(0, 30) || 'Pequena Leitora';
    const safeAge = Math.min(12, Math.max(4, Math.round(Number(state.profile.ageYears) || 7)));
    const safeVol = Math.min(100, Math.max(10, Math.round((state.profile.audioVolume ?? 0.95) * 100)));
    const safeRate = Math.min(115, Math.max(55, Math.round((state.profile.audioRate ?? 0.85) * 100)));
    const safeStars = Math.max(0, Math.round(Number(state.stars) || 0));
    const safeCoins = Math.max(0, Math.round(Number(state.coins) || 0));

    const [cp] = await db
      .insert(childProfiles)
      .values({
        userId: user.id,
        nickname: safeNickname,
        ageYears: safeAge,
        favoriteWorld: state.profile.favoriteWorld,
        avatarBadgeColor: state.profile.avatarBadgeColor,
        assessmentCompleted: Boolean(state.profile.assessmentCompleted),
        audioVolumePercent: safeVol,
        audioRatePercent: safeRate,
        stars: safeStars,
        coins: safeCoins,
        activePatternId: state.activePatternId,
        unlockedPatterns: Array.isArray(state.unlockedPatterns) ? state.unlockedPatterns.slice(0, 30) : ['NH'],
        unlockedMedals: Array.isArray(state.unlockedMedals) ? state.unlockedMedals.slice(0, 20) : [],
        ownedShopItems: Array.isArray(state.ownedShopItems)
          ? state.ownedShopItems.slice(0, 30)
          : ['item-claquete'],
        equippedShopItemId: String(state.equippedShopItemId || 'item-claquete').slice(0, 50),
        claimedMissions: Array.isArray(state.claimedMissions) ? state.claimedMissions.slice(0, 20) : [],
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: childProfiles.userId,
        set: {
          nickname: safeNickname,
          ageYears: safeAge,
          favoriteWorld: state.profile.favoriteWorld,
          avatarBadgeColor: state.profile.avatarBadgeColor,
          assessmentCompleted: Boolean(state.profile.assessmentCompleted),
          audioVolumePercent: safeVol,
          audioRatePercent: safeRate,
          stars: safeStars,
          coins: safeCoins,
          activePatternId: state.activePatternId,
          unlockedPatterns: Array.isArray(state.unlockedPatterns) ? state.unlockedPatterns.slice(0, 30) : ['NH'],
          unlockedMedals: Array.isArray(state.unlockedMedals) ? state.unlockedMedals.slice(0, 20) : [],
          ownedShopItems: Array.isArray(state.ownedShopItems)
            ? state.ownedShopItems.slice(0, 30)
            : ['item-claquete'],
          equippedShopItemId: String(state.equippedShopItemId || 'item-claquete').slice(0, 50),
          claimedMissions: Array.isArray(state.claimedMissions) ? state.claimedMissions.slice(0, 20) : [],
          updatedAt: new Date(),
        },
      })
      .returning();

    for (const m of Object.values(state.mastery || {})) {
      await db
        .insert(patternMastery)
        .values({
          childId: cp.id,
          patternId: m.patternId,
          attempts: Math.max(0, Math.round(m.attempts)),
          correctAttempts: Math.max(0, Math.round(m.correctAttempts)),
          independentCorrect: Math.max(0, Math.round(m.independentCorrect)),
          consecutiveErrors: Math.max(0, Math.round(m.consecutiveErrors)),
          hintsUsed: Math.max(0, Math.round(m.hintsUsed)),
          errorCounts: m.errorCounts,
          mastered: Boolean(m.mastered),
          nextReviewAt: new Date(m.nextReviewAt),
          lastPracticedAt: m.lastPracticedAt ? new Date(m.lastPracticedAt) : null,
        })
        .onConflictDoUpdate({
          target: [patternMastery.childId, patternMastery.patternId],
          set: {
            attempts: Math.max(0, Math.round(m.attempts)),
            correctAttempts: Math.max(0, Math.round(m.correctAttempts)),
            independentCorrect: Math.max(0, Math.round(m.independentCorrect)),
            consecutiveErrors: Math.max(0, Math.round(m.consecutiveErrors)),
            hintsUsed: Math.max(0, Math.round(m.hintsUsed)),
            errorCounts: m.errorCounts,
            mastered: Boolean(m.mastered),
            nextReviewAt: new Date(m.nextReviewAt),
            lastPracticedAt: m.lastPracticedAt ? new Date(m.lastPracticedAt) : null,
          },
        });
    }

    for (const w of Object.values(state.collectedWords || {})) {
      await db
        .insert(collectedWords)
        .values({
          childId: cp.id,
          wordId: w.wordId,
          readWithoutImage: Boolean(w.readWithoutImage),
          unlockedAt: new Date(w.unlockedAt),
        })
        .onConflictDoUpdate({
          target: [collectedWords.childId, collectedWords.wordId],
          set: {
            readWithoutImage: Boolean(w.readWithoutImage),
          },
        });
    }

    for (const s of (state.sessions || []).slice(-100)) {
      await db
        .insert(learningSessions)
        .values({
          childId: cp.id,
          clientSessionId: s.id,
          worldId: s.worldId,
          patternId: s.patternId,
          durationSeconds: Math.max(0, Math.round(s.durationSeconds)),
          wordsCompleted: s.wordsCompleted.slice(0, 20),
          starsEarned: Math.max(0, Math.round(s.starsEarned)),
          coinsEarned: Math.max(0, Math.round(s.coinsEarned ?? 30)),
          completedAt: new Date(s.completedAt),
        })
        .onConflictDoNothing({
          target: learningSessions.clientSessionId,
        });
    }

    return { savedAt: cp.updatedAt.toISOString() };
  } catch (error) {
    console.error('Database state write failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function resetChildStateForUid(uid: string) {
  try {
    const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (userRows.length === 0) return;
    await db.delete(childProfiles).where(eq(childProfiles.userId, userRows[0].id));
  } catch (error) {
    console.error('Database state reset failed:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
