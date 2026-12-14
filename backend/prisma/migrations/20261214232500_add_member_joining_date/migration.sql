-- AlterTable: add joining_date to members and backfill from created_at
ALTER TABLE "members" ADD COLUMN IF NOT EXISTS "joining_date" DATE;

UPDATE "members"
SET "joining_date" = COALESCE("joining_date", ("created_at" AT TIME ZONE 'UTC')::date);

ALTER TABLE "members" ALTER COLUMN "joining_date" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "members" ALTER COLUMN "joining_date" SET NOT NULL;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "members_gym_id_joining_date_idx" ON "members"("gym_id", "joining_date");
