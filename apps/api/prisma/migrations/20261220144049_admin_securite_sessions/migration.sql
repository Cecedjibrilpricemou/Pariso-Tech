-- Sécurité du compte administrateur : blocage après échecs, anti-rejeu TOTP,
-- date de changement du mot de passe.
ALTER TABLE "admins" ADD COLUMN     "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lockedUntil" TIMESTAMP(3),
ADD COLUMN     "passwordChangedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "totpLastUsedStep" INTEGER;

-- Sessions : un seul jeton opaque par session (cookie httpOnly), expiration
-- glissante et absolue. Les sessions existantes sont invalidées.
DELETE FROM "sessions";

ALTER TABLE "sessions" RENAME COLUMN "refreshTokenHash" TO "tokenHash";
ALTER INDEX "sessions_refreshTokenHash_key" RENAME TO "sessions_tokenHash_key";

ALTER TABLE "sessions" ADD COLUMN     "absoluteExpiresAt" TIMESTAMP(3) NOT NULL,
ADD COLUMN     "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
