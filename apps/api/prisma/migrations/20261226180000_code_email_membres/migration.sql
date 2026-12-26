-- Connexion des membres avec un code envoye par e-mail (lot 26).
ALTER TABLE "admins" ADD COLUMN     "emailCodeAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "emailCodeExpires" TIMESTAMP(3),
ADD COLUMN     "emailCodeHash" TEXT,
ADD COLUMN     "emailCodePurpose" TEXT,
ADD COLUMN     "emailCodeSendCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "emailCodeSentAt" TIMESTAMP(3),
ADD COLUMN     "emailCodeWindowStart" TIMESTAMP(3);

-- Les membres n'utilisent plus l'application d'authentification :
-- leur cle TOTP et leurs codes de secours sont effaces.
UPDATE "admins"
SET "totpSecret" = NULL,
    "totpEnabled" = false,
    "totpLastUsedStep" = NULL,
    "totpRecoveryCodes" = '{}'
WHERE "role" = 'MEMBER';
