# SCHEMA — Cloudflare D1 (SQLite + Drizzle ORM) & R2 Private Storage

## 1. Auth Tables (Managed by Better Auth)
- `user` (id, name, email, emailVerified, image, createdAt, updatedAt)
- `session` (id, userId, token, expiresAt [30 days], ipAddress, userAgent)
- `account` (id, userId, providerId [google | credential], accessToken, refreshToken)
- `verification` (id, identifier, value, expiresAt)

## 2. Application Tables

### `user_settings`
- `user_id` TEXT PRIMARY KEY REFERENCES user(id) ON DELETE CASCADE
- `plan_tier` TEXT NOT NULL DEFAULT 'free' -- 'free' | 'pro'
- `billing_customer_id` TEXT
- `subscription_id` TEXT
- `subscription_status` TEXT DEFAULT 'inactive' -- 'active' | 'canceled' | 'past_due' | 'inactive'
- `theme_mode` TEXT NOT NULL DEFAULT 'auto' -- 'auto' | 'day' | 'night'
- `night_start_hour` INTEGER NOT NULL DEFAULT 19
- `pin_hash` TEXT -- nullable SHA-256 salted hash for optional 4-digit PIN lock
- `global_silent_paper` INTEGER NOT NULL DEFAULT 0 -- 1 = AI disabled globally
- `timezone` TEXT NOT NULL DEFAULT 'UTC'
- `journal_setup_done` INTEGER NOT NULL DEFAULT 0 -- 0 = show first-time journal module picker
- `journal_modules_json` TEXT NOT NULL DEFAULT '["mood","day_score","sleep","screen_time","selfie","voice","story","photos","habits"]'
- `streak_freezes_available` INTEGER NOT NULL DEFAULT 1
- `last_freeze_used_date` TEXT
- `created_at` INTEGER NOT NULL
- `updated_at` INTEGER NOT NULL

### `journal_entries`
- `id` TEXT PRIMARY KEY
- `user_id` TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
- `entry_date` TEXT NOT NULL -- 'YYYY-MM-DD' (unique per user_id + entry_date)
- `chapter_title` TEXT -- auto-generated or user-edited book title
- `raw_content` TEXT -- untouched user writing or raw voice transcript
- `cleaned_content` TEXT -- optional AI-tidied version (null if Silent Paper)
- `highlight_line` TEXT -- "One good moment from today"
- `mood` TEXT -- 'radiant' | 'calm' | 'okay' | 'heavy' | 'stressed'
- `activity_tags_json` TEXT DEFAULT '[]' -- JSON array of short tags
- `photo_r2_key` TEXT -- private R2 object key (never public URL)
- `audio_r2_key` TEXT -- private R2 object key for 60s voice dump
- `audio_duration_sec` INTEGER
- `day_score` INTEGER -- 1-10 daily rating (nullable)
- `sleep_hours` REAL -- e.g. 7.5 (nullable)
- `screen_time_min` INTEGER -- total minutes (nullable)
- `selfie_r2_key` TEXT -- dedicated Daily Selfie private R2 key
- `photo_keys_json` TEXT DEFAULT '[]' -- JSON array of up to 4 Photo Memories
- `silent_paper` INTEGER NOT NULL DEFAULT 0 -- 1 = zero AI processing for this entry
- `is_closed` INTEGER NOT NULL DEFAULT 0 -- 1 = "Close Today" completed
- `closed_at` INTEGER
- `created_at` INTEGER NOT NULL
- `updated_at` INTEGER NOT NULL
-- UNIQUE INDEX idx_entries_user_date ON journal_entries(user_id, entry_date)

### `tasks`
- `id` TEXT PRIMARY KEY
- `user_id` TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
- `task_date` TEXT NOT NULL -- 'YYYY-MM-DD'
- `title` TEXT NOT NULL
- `time_slot` TEXT DEFAULT 'anytime' -- 'morning' | 'afternoon' | 'evening' | 'anytime'
- `is_top_three` INTEGER NOT NULL DEFAULT 0
- `is_completed` INTEGER NOT NULL DEFAULT 0
- `rolled_over_from` TEXT -- original 'YYYY-MM-DD' if moved by "Close Today"
- `sort_order` INTEGER NOT NULL DEFAULT 0
- `created_at` INTEGER NOT NULL
- `updated_at` INTEGER NOT NULL
-- INDEX idx_tasks_user_date ON tasks(user_id, task_date)

### `weekly_letters`
- `id` TEXT PRIMARY KEY
- `user_id` TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
- `week_start_date` TEXT NOT NULL -- Monday 'YYYY-MM-DD'
- `headline` TEXT NOT NULL
- `narrative_body` TEXT NOT NULL -- calm 5-line Sunday Life Letter
- `best_day_date` TEXT
- `energy_pattern` TEXT
- `tasks_completed_count` INTEGER NOT NULL DEFAULT 0
- `pages_written_count` INTEGER NOT NULL DEFAULT 0
- `created_at` INTEGER NOT NULL
-- UNIQUE INDEX idx_letters_user_week ON weekly_letters(user_id, week_start_date)

### `ai_usage_logs` (Cost & Abuse Protection)
- `id` TEXT PRIMARY KEY
- `user_id` TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
- `action_type` TEXT NOT NULL -- 'voice_transcribe' | 'clean_up' | 'talk_tomorrow' | 'ask_past' | 'sunday_letter'
- `usage_date` TEXT NOT NULL -- 'YYYY-MM-DD'
- `created_at` INTEGER NOT NULL

### `habits`
- `id` TEXT PRIMARY KEY
- `user_id` TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
- `name` TEXT NOT NULL
- `emoji` TEXT NOT NULL DEFAULT '✨'
- `color_tint` TEXT NOT NULL DEFAULT '#C5E3D3'
- `frequency_type` TEXT NOT NULL DEFAULT 'daily' -- 'daily' | 'weekdays' | 'custom'
- `custom_days_json` TEXT NOT NULL DEFAULT '[1,2,3,4,5,6,7]'
- `sort_order` INTEGER NOT NULL DEFAULT 0
- `is_archived` INTEGER NOT NULL DEFAULT 0
- `created_at` INTEGER NOT NULL
- `updated_at` INTEGER NOT NULL

### `habit_logs`
- `id` TEXT PRIMARY KEY
- `user_id` TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
- `habit_id` TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE
- `log_date` TEXT NOT NULL -- 'YYYY-MM-DD'
- `is_completed` INTEGER NOT NULL DEFAULT 1
- `created_at` INTEGER NOT NULL
-- UNIQUE INDEX idx_habit_logs_unique ON habit_logs(user_id, habit_id, log_date)

### `user_achievements`
- `id` TEXT PRIMARY KEY
- `user_id` TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
- `badge_key` TEXT NOT NULL
- `unlocked_at` INTEGER NOT NULL
-- UNIQUE INDEX idx_achievements_unique ON user_achievements(user_id, badge_key)

## 3. Private Media Storage (Cloudflare R2 Bucket: `selflog-media`)
- Photos stored at: `users/{userId}/photos/{YYYY-MM-DD}-{uuid}.webp` (compressed client-side <= 1MB)
- Audio stored at: `users/{userId}/audio/{YYYY-MM-DD}-{uuid}.webm` (or `.m4a` on Safari, max 120s)
- Access rule: Served ONLY via authenticated API route `/api/media/[...key]` verifying session `user.id === pathUserId`.