-- CreateEnum
CREATE TYPE "MessageStatus" AS ENUM ('NEW', 'READ', 'ANSWERED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "MessageSubject" AS ENUM ('QUESTION', 'PROJECT', 'PARTNERSHIP', 'OTHER');

-- CreateEnum
CREATE TYPE "ReplyAuthor" AS ENUM ('TEAM', 'VISITOR');

-- AlterTable
ALTER TABLE "requests" ADD COLUMN     "replyTokenExpiresAt" TIMESTAMP(3),
ADD COLUMN     "replyTokenHash" TEXT,
ADD COLUMN     "unreadReply" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "contact_messages" (
    "id" UUID NOT NULL,
    "status" "MessageStatus" NOT NULL DEFAULT 'NEW',
    "subject" "MessageSubject" NOT NULL,
    "fullName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "message" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'fr',
    "acknowledgedAt" TIMESTAMP(3),
    "replyTokenHash" TEXT,
    "replyTokenExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "replies" (
    "id" UUID NOT NULL,
    "messageId" UUID,
    "requestId" UUID,
    "author" "ReplyAuthor" NOT NULL,
    "adminId" UUID,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "replies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contact_messages_replyTokenHash_key" ON "contact_messages"("replyTokenHash");

-- CreateIndex
CREATE INDEX "contact_messages_status_createdAt_idx" ON "contact_messages"("status", "createdAt");

-- CreateIndex
CREATE INDEX "contact_messages_email_createdAt_idx" ON "contact_messages"("email", "createdAt");

-- CreateIndex
CREATE INDEX "replies_messageId_createdAt_idx" ON "replies"("messageId", "createdAt");

-- CreateIndex
CREATE INDEX "replies_requestId_createdAt_idx" ON "replies"("requestId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "requests_replyTokenHash_key" ON "requests"("replyTokenHash");

-- AddForeignKey
ALTER TABLE "replies" ADD CONSTRAINT "replies_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "contact_messages"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replies" ADD CONSTRAINT "replies_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "replies" ADD CONSTRAINT "replies_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "admins"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Bloc « Écrivez-nous » de l'accueil, ajouté à la fin (base déjà remplie ;
-- une base neuve le reçoit du seed).
INSERT INTO "home_sections" ("key", "position", "isVisible", "title", "subtitle", "updatedAt")
SELECT 'contact', MAX("position") + 1, true,
  '{"fr":"Écrivez-nous","en":"Write to us"}'::jsonb,
  '{"fr":"Une question, un projet ? Laissez-nous un message : nous vous répondons par e-mail.","en":"A question or a project? Leave us a message and we will reply by email."}'::jsonb,
  CURRENT_TIMESTAMP
FROM "home_sections"
HAVING COUNT(*) > 0
ON CONFLICT ("key") DO NOTHING;
