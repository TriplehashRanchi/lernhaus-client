-- A lead can carry labels ("tags") the school makes up.
ALTER TABLE "Lead" ADD COLUMN "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
