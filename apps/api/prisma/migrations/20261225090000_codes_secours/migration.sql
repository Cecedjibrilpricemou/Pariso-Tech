-- Codes de secours de la verification en deux etapes (lot 24).
ALTER TABLE "admins" ADD COLUMN     "totpRecoveryCodes" TEXT[] DEFAULT ARRAY[]::TEXT[];
