import { IndianRupee, Users, BookOpen } from "lucide-react";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { formatInr } from "@/lib/money";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Overview" };

export default async function DashboardOverview() {
  const { user, creator } = await requireCreator("/dashboard");

  const [revenue, students, courses] = await Promise.all([
    db.order.aggregate({
      where: { status: "PAID", course: { creatorId: creator.id } },
      _sum: { amountInr: true },
    }),
    db.enrollment.count({ where: { course: { creatorId: creator.id } } }),
    db.course.count({ where: { creatorId: creator.id } }),
  ]);

  const stats = [
    { label: "Revenue", value: formatInr(revenue._sum.amountInr ?? 0), icon: IndianRupee },
    { label: "Students", value: students, icon: Users },
    { label: "Courses", value: courses, icon: BookOpen },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold tracking-tight">
        Welcome, {creator.displayName || user.name}
      </h1>
      <p className="mt-1 text-muted-foreground">Here is how your courses are doing.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {stats.map(({ label, value, icon: Icon }) => (
          <Card key={label}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
                <Icon className="h-4 w-4 text-brand-600" aria-hidden />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-semibold tracking-tight">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Recent sales</h2>
      <EmptyState
        icon={IndianRupee}
        title="No sales yet"
        description="When a student buys one of your courses, it will show up here."
      />
    </div>
  );
}
