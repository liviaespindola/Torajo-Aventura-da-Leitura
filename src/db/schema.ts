import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const childProfiles = pgTable('child_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  nickname: text('nickname').notNull().default('Pequena Leitora'),
  ageYears: integer('age_years').notNull().default(7),
  favoriteWorld: text('favorite_world').notNull().default('universo-torajo'),
  avatarBadgeColor: text('avatar_badge_color').notNull().default('#16a34a'),
  assessmentCompleted: boolean('assessment_completed').notNull().default(false),
  audioVolumePercent: integer('audio_volume_percent').notNull().default(95),
  audioRatePercent: integer('audio_rate_percent').notNull().default(85),
  stars: integer('stars').notNull().default(0),
  coins: integer('coins').notNull().default(30),
  activePatternId: text('active_pattern_id').notNull().default('NH'),
  unlockedPatterns: jsonb('unlocked_patterns').$type<string[]>().notNull().default(['NH']),
  unlockedMedals: jsonb('unlocked_medals').$type<string[]>().notNull().default([]),
  ownedShopItems: jsonb('owned_shop_items').$type<string[]>().notNull().default(['item-claquete']),
  equippedShopItemId: text('equipped_shop_item_id').notNull().default('item-claquete'),
  claimedMissions: jsonb('claimed_missions').$type<string[]>().notNull().default([]),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const patternMastery = pgTable(
  'pattern_mastery',
  {
    id: serial('id').primaryKey(),
    childId: integer('child_id')
      .references(() => childProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    patternId: text('pattern_id').notNull(),
    attempts: integer('attempts').notNull().default(0),
    correctAttempts: integer('correct_attempts').notNull().default(0),
    independentCorrect: integer('independent_correct').notNull().default(0),
    consecutiveErrors: integer('consecutive_errors').notNull().default(0),
    hintsUsed: integer('hints_used').notNull().default(0),
    errorCounts: jsonb('error_counts')
      .$type<Record<'A' | 'B' | 'C' | 'D' | 'E', number>>()
      .notNull()
      .default({ A: 0, B: 0, C: 0, D: 0, E: 0 }),
    mastered: boolean('mastered').notNull().default(false),
    nextReviewAt: timestamp('next_review_at').defaultNow().notNull(),
    lastPracticedAt: timestamp('last_practiced_at'),
  },
  (table) => [uniqueIndex('pattern_mastery_child_pattern_idx').on(table.childId, table.patternId)],
);

export const collectedWords = pgTable(
  'collected_words',
  {
    id: serial('id').primaryKey(),
    childId: integer('child_id')
      .references(() => childProfiles.id, { onDelete: 'cascade' })
      .notNull(),
    wordId: text('word_id').notNull(),
    readWithoutImage: boolean('read_without_image').notNull().default(false),
    unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('collected_words_child_word_idx').on(table.childId, table.wordId)],
);

export const learningSessions = pgTable('learning_sessions', {
  id: serial('id').primaryKey(),
  childId: integer('child_id')
    .references(() => childProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  clientSessionId: text('client_session_id').notNull().unique(),
  worldId: text('world_id').notNull(),
  patternId: text('pattern_id').notNull(),
  durationSeconds: integer('duration_seconds').notNull().default(60),
  wordsCompleted: jsonb('words_completed').$type<string[]>().notNull().default([]),
  starsEarned: integer('stars_earned').notNull().default(3),
  coinsEarned: integer('coins_earned').notNull().default(30),
  completedAt: timestamp('completed_at').defaultNow().notNull(),
});
