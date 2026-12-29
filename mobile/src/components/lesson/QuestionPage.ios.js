import { Redirect } from "expo-router";

// Left out of the iPhone app for now: other students read these, and Apple wants Report and Block wherever people write to
// each other (guideline 1.2). Delete this file once they are there. See COMMENTS AND Q&A in PARKED-FEATURES.md.
export default function QuestionPage() {
  return <Redirect href="/courses" />;
}
