-- Drop existing strict user FK to change ON DELETE CASCADE -> ON DELETE SET NULL and make user_id nullable
ALTER TABLE "staff" DROP CONSTRAINT IF EXISTS "staff_user_id_fkey";
ALTER TABLE "staff" ALTER COLUMN "user_id" DROP NOT NULL;
ALTER TABLE "staff" ADD CONSTRAINT "staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Add extended staff profile and employment columns (nullable first for safe backfill)
ALTER TABLE "staff"
  ADD COLUMN IF NOT EXISTS "employee_code" VARCHAR(50),
  ADD COLUMN IF NOT EXISTS "full_name" VARCHAR(150),
  ADD COLUMN IF NOT EXISTS "phone" VARCHAR(20),
  ADD COLUMN IF NOT EXISTS "email" VARCHAR(150),
  ADD COLUMN IF NOT EXISTS "profile_photo" TEXT,
  ADD COLUMN IF NOT EXISTS "date_of_birth" DATE,
  ADD COLUMN IF NOT EXISTS "gender" VARCHAR(20),
  ADD COLUMN IF NOT EXISTS "address" TEXT,
  ADD COLUMN IF NOT EXISTS "emergency_contact" VARCHAR(150),
  ADD COLUMN IF NOT EXISTS "department" VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "employment_type" VARCHAR(30) NOT NULL DEFAULT 'full_time';

-- Backfill personal details from linked users where present
UPDATE "staff" s
SET
  "full_name" = COALESCE(NULLIF(s."full_name", ''), u."full_name", 'Staff Member'),
  "phone" = COALESCE(NULLIF(s."phone", ''), NULLIF(u."mobile", ''), 'N/A'),
  "email" = COALESCE(s."email", u."email")
FROM "users" u
WHERE s."user_id" = u."id";

-- Fallback backfill for any rows without a linked user
UPDATE "staff"
SET
  "full_name" = COALESCE(NULLIF("full_name", ''), 'Staff Member'),
  "phone" = COALESCE(NULLIF("phone", ''), 'N/A')
WHERE "full_name" IS NULL OR "phone" IS NULL;

-- Backfill sequential employee_code per gym for existing rows
WITH numbered AS (
  SELECT
    id,
    EXTRACT(YEAR FROM COALESCE(created_at, NOW()))::int AS yr,
    ROW_NUMBER() OVER (PARTITION BY gym_id ORDER BY created_at ASC, id ASC) AS rn
  FROM "staff"
  WHERE "employee_code" IS NULL
)
UPDATE "staff" s
SET "employee_code" = 'EMP-' || n.yr::text || '-' || LPAD(n.rn::text, 4, '0')
FROM numbered n
WHERE s.id = n.id;

-- Enforce NOT NULL after backfill
ALTER TABLE "staff"
  ALTER COLUMN "employee_code" SET NOT NULL,
  ALTER COLUMN "full_name" SET NOT NULL,
  ALTER COLUMN "phone" SET NOT NULL;

-- Create Indexes on staff
CREATE UNIQUE INDEX IF NOT EXISTS "staff_gym_id_employee_code_key" ON "staff"("gym_id", "employee_code");
CREATE INDEX IF NOT EXISTS "staff_gym_id_phone_idx" ON "staff"("gym_id", "phone");
CREATE INDEX IF NOT EXISTS "staff_gym_id_email_idx" ON "staff"("gym_id", "email");
CREATE INDEX IF NOT EXISTS "staff_gym_id_department_idx" ON "staff"("gym_id", "department");

-- Create Staff Salary History Table
CREATE TABLE IF NOT EXISTS "staff_salaries" (
    "id" UUID NOT NULL,
    "gym_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "salary_type" VARCHAR(20) NOT NULL DEFAULT 'monthly',
    "basic_salary" DECIMAL(12,2) NOT NULL,
    "allowances" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "deductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "effective_from" DATE NOT NULL,
    "notes" TEXT,
    "is_current" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_salaries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "staff_salaries_gym_id_staff_id_is_current_idx" ON "staff_salaries"("gym_id", "staff_id", "is_current");
CREATE INDEX IF NOT EXISTS "staff_salaries_staff_id_effective_from_idx" ON "staff_salaries"("staff_id", "effective_from");

ALTER TABLE "staff_salaries" ADD CONSTRAINT "staff_salaries_gym_id_fkey" FOREIGN KEY ("gym_id") REFERENCES "gyms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_salaries" ADD CONSTRAINT "staff_salaries_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_salaries" ADD CONSTRAINT "staff_salaries_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill initial salary history rows for any existing staff records that already have salary set
INSERT INTO "staff_salaries" (
  "id", "gym_id", "staff_id", "salary_type", "basic_salary", "allowances", "deductions", "effective_from", "notes", "is_current", "created_at"
)
SELECT
  gen_random_uuid(),
  s."gym_id",
  s."id",
  'monthly',
  s."salary",
  0,
  0,
  COALESCE(s."joining_date", s."created_at"::date),
  'Initial salary record',
  true,
  s."created_at"
FROM "staff" s
WHERE s."salary" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "staff_salaries" ss WHERE ss."staff_id" = s."id"
  );
