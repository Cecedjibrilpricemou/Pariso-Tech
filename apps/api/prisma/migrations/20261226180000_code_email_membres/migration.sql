-- Connexion des membres avec un code envoye par e-mail (lot 26).
ALTER TABLE "admins" ADD COLUMN     "emailCodeAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "emailCodeExpires" TIMESTAMP(3),
ADD COLUMN     "emailCodeHash" TEXT,
ADD COLUMN     "emailCodePurpose" TEXT,
ADD COLUMN     "emailCodeSendCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "emailCodeSentAt" TIMESTAMP(3),
ADD COLUMN     "emailCodeWindowStart" TIMESTAMP(3);

-- Les cles TOTP et codes de secours deja poses par des membres sont gardes
-- (decision du 2026-12-26) : le serveur ne les accepte plus pour un membre.
