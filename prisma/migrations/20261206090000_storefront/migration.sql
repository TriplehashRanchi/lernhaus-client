-- Storefront: a tagline, a banner picture and social links on the creator.
ALTER TABLE "Creator" ADD COLUMN     "coverUrl" TEXT,
ADD COLUMN     "socialLinks" JSONB,
ADD COLUMN     "tagline" TEXT;
