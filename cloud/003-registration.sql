-- Only the verified registration transaction creates an intent and consumes it.
-- This also prevents older Pages releases from creating unverified accounts.
CREATE TABLE IF NOT EXISTS registration_intents (
 username TEXT PRIMARY KEY COLLATE NOCASE,
 email TEXT UNIQUE NOT NULL COLLATE NOCASE
);
CREATE TRIGGER IF NOT EXISTS require_verified_signup BEFORE INSERT ON users
WHEN NEW.role='USER' AND NOT EXISTS(SELECT 1 FROM registration_intents WHERE username=NEW.username)
BEGIN
 SELECT RAISE(ABORT,'email verification required');
END;
CREATE TRIGGER IF NOT EXISTS attach_verified_email AFTER INSERT ON users
WHEN NEW.role='USER'
BEGIN
 INSERT INTO mail_accounts(uid,email) SELECT NEW.id,email FROM registration_intents WHERE username=NEW.username;
 DELETE FROM registration_intents WHERE username=NEW.username;
END;
