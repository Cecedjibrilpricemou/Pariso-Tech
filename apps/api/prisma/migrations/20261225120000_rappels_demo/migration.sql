-- Rappel de demo la veille et e-mail du matin a l equipe (lot 25).
ALTER TABLE "appointments" ADD COLUMN     "ownerNotifiedAt" TIMESTAMP(3),
ADD COLUMN     "reminderSentAt" TIMESTAMP(3);
