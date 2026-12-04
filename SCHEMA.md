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

## 3. Private Media Storage (Cloudflare R2 Bucket: `selflog-media`)
- Photos stored at: `users/{userId}/photos/{YYYY-MM-DD}-{uuid}.webp` (compressed client-side <= 1MB)
- Audio stored at: `users/{userId}/audio/{YYYY-MM-DD}-{uuid}.webm` (or `.m4a` on Safari, max 120s)
- Access rule: Served ONLY via authenticated API route `/api/media/[...key]` verifying session `user.id === pathUserId`.