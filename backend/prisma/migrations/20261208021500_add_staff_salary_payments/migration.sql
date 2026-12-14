-- CreateTable: staff_salary_payments
CREATE TABLE IF NOT EXISTS "staff_salary_payments" (
    "id" UUID NOT NULL,
    "gym_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "staff_salary_id" UUID,
    "payment_code" VARCHAR(50) NOT NULL,
    "pay_period" VARCHAR(7) NOT NULL,
    "payment_date" DATE NOT NULL,
    "payment_type" VARCHAR(30) NOT NULL DEFAULT 'salary',
    "base_salary_snapshot" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "allowances_snapshot" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "deductions_snapshot" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "bonus_amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "extra_deduction" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "paid_amount" DECIMAL(12,2) NOT NULL,
    "payment_method" VARCHAR(30) NOT NULL,
    "transaction_reference" VARCHAR(150),
    "status" VARCHAR(20) NOT NULL DEFAULT 'paid',
    "notes" TEXT,
    "void_reason" TEXT,
    "voided_at" TIMESTAMPTZ,
    "voided_by_id" UUID,
    "created_by_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_salary_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "staff_salary_payments_gym_id_payment_code_key" ON "staff_salary_payments"("gym_id", "payment_code");
CREATE INDEX IF NOT EXISTS "staff_salary_payments_gym_id_staff_id_pay_period_idx" ON "staff_salary_payments"("gym_id", "staff_id", "pay_period");
CREATE INDEX IF NOT EXISTS "staff_salary_payments_gym_id_staff_id_status_idx" ON "staff_salary_payments"("gym_id", "staff_id", "status");
CREATE INDEX IF NOT EXISTS "staff_salary_payments_gym_id_payment_date_idx" ON "staff_salary_payments"("gym_id", "payment_date");

-- AddForeignKey
ALTER TABLE "staff_salary_payments" ADD CONSTRAINT "staff_salary_payments_gym_id_fkey" FOREIGN KEY ("gym_id") REFERENCES "gyms"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_salary_payments" ADD CONSTRAINT "staff_salary_payments_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "staff_salary_payments" ADD CONSTRAINT "staff_salary_payments_staff_salary_id_fkey" FOREIGN KEY ("staff_salary_id") REFERENCES "staff_salaries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "staff_salary_payments" ADD CONSTRAINT "staff_salary_payments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "staff_salary_payments" ADD CONSTRAINT "staff_salary_payments_voided_by_id_fkey" FOREIGN KEY ("voided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
