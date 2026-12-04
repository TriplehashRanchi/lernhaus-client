// The shared demo school lives on a reserved, non-deliverable email domain (".invalid" can never
// receive mail), so nothing sent to a demo address can ever reach a real person.
export const DEMO_EMAIL_DOMAIN = "demo.invalid";
export const DEMO_CREATOR_EMAIL = `demo-creator@${DEMO_EMAIL_DOMAIN}`;
export const DEMO_STUDENT_EMAIL = `demo-student@${DEMO_EMAIL_DOMAIN}`;

// Sample videos and files shared by the demo school; real creators' media is never under this prefix.
export const DEMO_MEDIA_PREFIX = "demo-samples/";

// True for any address on the demo domain, whatever its case.
export function isDemoEmail(email) {
  return typeof email === "string" && email.trim().toLowerCase().endsWith(`@${DEMO_EMAIL_DOMAIN}`);
}

// The n-th fake student of the demo school.
export function sampleStudentEmail(n) {
  return `student-${n}@${DEMO_EMAIL_DOMAIN}`;
}

// True for an address sampleStudentEmail makes, whatever its case.
const SAMPLE_STUDENT = new RegExp(`^student-\\d+@${DEMO_EMAIL_DOMAIN.replaceAll(".", "\\.")}$`, "i");
export function isSampleStudentEmail(email) {
  return typeof email === "string" && SAMPLE_STUDENT.test(email.trim());
}
