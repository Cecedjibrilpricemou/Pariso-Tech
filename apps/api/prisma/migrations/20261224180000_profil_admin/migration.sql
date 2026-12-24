-- AlterTable
ALTER TABLE "admins" ADD COLUMN     "avatarFile" TEXT,
ADD COLUMN     "emailTokenExpires" TIMESTAMP(3),
ADD COLUMN     "emailTokenHash" TEXT,
ADD COLUMN     "name" VARCHAR(80),
ADD COLUMN     "pendingEmail" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "admins_emailTokenHash_key" ON "admins"("emailTokenHash");
