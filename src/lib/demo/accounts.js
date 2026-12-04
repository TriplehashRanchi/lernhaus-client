import { db } from "@/lib/db";
import { DEMO_CREATOR_EMAIL } from "@/lib/demo/constants";

// The shared demo school's creator, or null while it has not been set up yet.
export async function demoCreator() {
  return db.creator.findFirst({ where: { user: { email: DEMO_CREATOR_EMAIL } } });
}
