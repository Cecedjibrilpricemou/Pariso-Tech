-- Mot de passe oublie (lot 34) : lien envoye par e-mail, valable 30 minutes,
-- une seule fois. Seule l'empreinte SHA-256 du jeton est gardee.
ALTER TABLE "admins" ADD COLUMN     "resetTokenHash" TEXT,
ADD COLUMN     "resetTokenExpires" TIMESTAMP(3),
ADD COLUMN     "resetLoginPath" TEXT;

CREATE UNIQUE INDEX "admins_resetTokenHash_key" ON "admins"("resetTokenHash");
