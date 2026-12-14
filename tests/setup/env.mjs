import { inject } from "vitest";

// Every test file talks to the test database only, with fixed settings.
process.env.DATABASE_URL = inject("databaseUrl");
process.env.DIRECT_URL = inject("databaseUrl");
process.env.ENCRYPTION_KEY = "11".repeat(32);
process.env.R2_PUBLIC_URL = "https://files.example.test";
delete process.env.PLATFORM_COMMISSION_PERCENT; // 5%
delete process.env.PAYOUT_HOLD_DAYS; // 7 days
delete process.env.MIN_PAYOUT_INR; // ₹500
// Real payment, email and storage services are never called from tests.
for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET", "RAZORPAY_TEST_KEY_ID", "RAZORPAY_TEST_KEY_SECRET", "RAZORPAY_TEST_WEBHOOK_SECRET", "SMTP_HOST", "PLUNK_API_KEY", "SUPABASE_SERVICE_ROLE_KEY"]) {
  delete process.env[k];
}
