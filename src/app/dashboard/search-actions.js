"use server";

import { requireCreator } from "@/lib/auth";
import { searchSchool } from "@/lib/dashboard-search";

// The sidebar search, always limited to the signed-in person's school and modules.
export async function searchDashboard(query) {
  const { creator, member } = await requireCreator("/dashboard");
  return searchSchool({ creatorId: creator.id, member, query });
}
