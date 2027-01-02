-- Apercu mobile d une plateforme (lot 35) : capture au format telephone
-- posee devant l ordinateur sur l accueil.
ALTER TABLE "products" ADD COLUMN     "mobilePreviewId" UUID;

ALTER TABLE "products" ADD CONSTRAINT "products_mobilePreviewId_fkey" FOREIGN KEY ("mobilePreviewId") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
