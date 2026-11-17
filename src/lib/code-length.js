// How many digits the sign-in code has. Supabase decides this (Authentication > Email > "Email OTP Length");
// keep NEXT_PUBLIC_LOGIN_CODE_LENGTH equal to that setting. Supabase's default is 6.
const n = Number(process.env.NEXT_PUBLIC_LOGIN_CODE_LENGTH);
export const CODE_LENGTH = Number.isInteger(n) && n >= 6 && n <= 10 ? n : 6;
