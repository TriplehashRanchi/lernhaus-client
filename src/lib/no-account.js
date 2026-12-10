import { isAcademy } from "@/lib/site";

// What someone sees when they ask for a sign-in code for an email that has no account. On an academy, accounts are
// made when someone buys, so the likely mistake is using a different email from the one they bought with.
export const noAccountMessage = () =>
  isAcademy()
    ? "There's no account with this email. Use the email you bought your course with."
    : "There's no account with this email. Check it for typos, or sign up.";
