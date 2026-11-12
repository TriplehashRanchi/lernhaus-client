import { Users } from "lucide-react";
import { requireCreator } from "@/lib/auth";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Students" };

export default async function StudentsPage() {
  await requireCreator("/dashboard/students");
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold tracking-tight">Students</h1>
      <div className="mt-6">
        <EmptyState
          icon={Users}
          title="No students yet"
          description="Students who buy or join your courses will appear here with their progress."
        />
      </div>
    </div>
  );
}
