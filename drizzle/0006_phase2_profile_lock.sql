ALTER TABLE user_settings ADD COLUMN avatar_mascot TEXT;
ALTER TABLE user_settings ADD COLUMN pin_salt TEXT;
ALTER TABLE user_settings ADD COLUMN lock_auto_minutes INTEGER NOT NULL DEFAULT 0;
ALTER TABLE user_settings ADD COLUMN lock_recovery_hash TEXT;
