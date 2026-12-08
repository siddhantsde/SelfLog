import {
  sqliteTable,
  text,
  integer,
  real,
  uniqueIndex,
  index,
} from "drizzle-orm/sqlite-core";

// ==========================================
// 1. Better Auth Tables
// ==========================================

export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" })
    .notNull()
    .default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const session = sqliteTable("session", {
  id: text("id").primaryKey(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = sqliteTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: integer("access_token_expires_at", {
    mode: "timestamp_ms",
  }),
  refreshTokenExpiresAt: integer("refresh_token_expires_at", {
    mode: "timestamp_ms",
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const verification = sqliteTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }),
});

// ==========================================
// 2. Selflog Application Tables
// ==========================================

export const userSettings = sqliteTable("user_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  planTier: text("plan_tier").notNull().default("free"),
  billingCustomerId: text("billing_customer_id"),
  subscriptionId: text("subscription_id"),
  subscriptionStatus: text("subscription_status").default("inactive"),
  themeMode: text("theme_mode").notNull().default("auto"),
  nightStartHour: integer("night_start_hour").notNull().default(19),
  pinHash: text("pin_hash"),
  pinSalt: text("pin_salt"),
  lockAutoMinutes: integer("lock_auto_minutes").notNull().default(0),
  lockRecoveryHash: text("lock_recovery_hash"),
  globalSilentPaper: integer("global_silent_paper").notNull().default(0),
  timezone: text("timezone").notNull().default("UTC"),
  journalSetupDone: integer("journal_setup_done").notNull().default(0),
  journalModulesJson: text("journal_modules_json")
    .notNull()
    .default(
      '["mood","day_score","sleep","screen_time","energy","emotions","selfie","photos","voice","story","habits"]'
    ),
  streakFreezesAvailable: integer("streak_freezes_available")
    .notNull()
    .default(1),
  lastFreezeUsedDate: text("last_freeze_used_date"),
  avatarR2Key: text("avatar_r2_key"),
  avatarMascot: text("avatar_mascot"),
  avatarColor: text("avatar_color").notNull().default("#2D533E"),
  birthday: text("birthday"),
  focusGoalsJson: text("focus_goals_json").notNull().default("[]"),
  journalingRhythm: text("journaling_rhythm").notNull().default("anytime"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const journalEntries = sqliteTable(
  "journal_entries",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    entryDate: text("entry_date").notNull(),
    chapterTitle: text("chapter_title"),
    rawContent: text("raw_content"),
    cleanedContent: text("cleaned_content"),
    highlightLine: text("highlight_line"),
    mood: text("mood"),
    activityTagsJson: text("activity_tags_json").default("[]"),
    photoR2Key: text("photo_r2_key"),
    audioR2Key: text("audio_r2_key"),
    audioDurationSec: integer("audio_duration_sec"),
    dayScore: integer("day_score"),
    sleepHours: real("sleep_hours"),
    screenTimeMin: integer("screen_time_min"),
    energyLevel: text("energy_level"),
    emotionsJson: text("emotions_json").notNull().default("[]"),
    diarySectionsJson: text("diary_sections_json").notNull().default("{}"),
    selfieR2Key: text("selfie_r2_key"),
    photoKeysJson: text("photo_keys_json").default("[]"),
    silentPaper: integer("silent_paper").notNull().default(0),
    isFavorite: integer("is_favorite").notNull().default(0),
    isClosed: integer("is_closed").notNull().default(0),
    closedAt: integer("closed_at"),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_entries_user_date").on(table.userId, table.entryDate),
  ]
);

export const tasks = sqliteTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    taskDate: text("task_date").notNull(),
    title: text("title").notNull(),
    timeSlot: text("time_slot").default("anytime"),
    isTopThree: integer("is_top_three").notNull().default(0),
    isCompleted: integer("is_completed").notNull().default(0),
    rolledOverFrom: text("rolled_over_from"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("idx_tasks_user_date").on(table.userId, table.taskDate)]
);

export const weeklyLetters = sqliteTable(
  "weekly_letters",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    weekStartDate: text("week_start_date").notNull(),
    headline: text("headline").notNull(),
    narrativeBody: text("narrative_body").notNull(),
    bestDayDate: text("best_day_date"),
    energyPattern: text("energy_pattern"),
    tasksCompletedCount: integer("tasks_completed_count").notNull().default(0),
    pagesWrittenCount: integer("pages_written_count").notNull().default(0),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_letters_user_week").on(table.userId, table.weekStartDate),
  ]
);

export const aiUsageLogs = sqliteTable("ai_usage_logs", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  actionType: text("action_type").notNull(),
  usageDate: text("usage_date").notNull(),
  createdAt: integer("created_at").notNull(),
});

export const habits = sqliteTable(
  "habits",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    emoji: text("emoji").notNull().default("✨"),
    colorTint: text("color_tint").notNull().default("#C5E3D3"),
    frequencyType: text("frequency_type").notNull().default("daily"),
    customDaysJson: text("custom_days_json").notNull().default("[1,2,3,4,5,6,7]"),
    sortOrder: integer("sort_order").notNull().default(0),
    isArchived: integer("is_archived").notNull().default(0),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("idx_habits_user").on(table.userId)]
);

export const habitLogs = sqliteTable(
  "habit_logs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    habitId: text("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    logDate: text("log_date").notNull(),
    isCompleted: integer("is_completed").notNull().default(1),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_habit_logs_unique").on(
      table.userId,
      table.habitId,
      table.logDate
    ),
  ]
);

export const userAchievements = sqliteTable(
  "user_achievements",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    badgeKey: text("badge_key").notNull(),
    unlockedAt: integer("unlocked_at").notNull(),
  },
  (table) => [
    uniqueIndex("idx_achievements_unique").on(table.userId, table.badgeKey),
  ]
);

export const bucketListItems = sqliteTable(
  "bucket_list_items",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    category: text("category").notNull().default("experience"),
    emoji: text("emoji").notNull().default("✨"),
    isCompleted: integer("is_completed").notNull().default(0),
    completedDate: text("completed_date"),
    note: text("note"),
    photoR2Key: text("photo_r2_key"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: integer("created_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [index("idx_bucket_user").on(table.userId)]
);

export const schema = {
  user,
  session,
  account,
  verification,
  userSettings,
  journalEntries,
  tasks,
  weeklyLetters,
  aiUsageLogs,
  habits,
  habitLogs,
  userAchievements,
  bucketListItems,
};
