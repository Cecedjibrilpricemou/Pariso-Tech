-- CreateEnum
CREATE TYPE "AdminRole" AS ENUM ('OWNER', 'MEMBER');

-- AlterTable
ALTER TABLE "admins" ADD COLUMN     "disabledAt" TIMESTAMP(3),
ADD COLUMN     "invitationExpires" TIMESTAMP(3),
ADD COLUMN     "invitationLoginPath" TEXT,
ADD COLUMN     "invitationTokenHash" TEXT,
ADD COLUMN     "permissions" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "role" "AdminRole" NOT NULL DEFAULT 'MEMBER';

-- Les comptes déjà là (le compte créé à l'installation) sont propriétaires.
UPDATE "admins" SET "role" = 'OWNER';

-- CreateIndex
CREATE UNIQUE INDEX "admins_invitationTokenHash_key" ON "admins"("invitationTokenHash");
