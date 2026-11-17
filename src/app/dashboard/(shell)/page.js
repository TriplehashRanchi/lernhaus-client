import Link from "next/link";
import { ArrowRight, Check, IndianRupee, Users, BookOpen, Tag, TriangleAlert } from "lucide-react";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { formatInr } from "@/lib/money";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { cn } from "@/lib/utils";

export const metadata = { title: "Get started" };

export default async function DashboardOverview() {
  const { user, creator } = await requireCreator("/dashboard");

  const [revenue, students, offers, publishedOffers, courses, published] = await Promise.all([
    db.order.aggregate({
      where: { status: "PAID", offer: { creatorId: creator.id } },
      _sum: { amountInr: true },
    }),
    db.enrollment.count({ where: { course: { creatorId: creator.id } } }),
    db.offer.count({ where: { creatorId: creator.id } }),
    db.offer.count({ where: { creatorId: creator.id, status: "PUBLISHED" } }),
    db.course.count({ where: { creatorId: creator.id } }),
    db.course.count({ where: { creatorId: creator.id, status: "PUBLISHED" } }),
  ]);

  const razorpayConnected = Boolean(creator.razorpayKeyId && creator.razorpayKeySecret);

  const steps = [
    { label: "Create your account", done: true },
    { label: "Set up your creator page", done: true, href: "/dashboard/settings" },
    { label: "Create your first offer", done: offers > 0, href: "/dashboard/offers/new" },
    { label: "Create your first course", done: courses > 0, href: offers > 0 ? "/dashboard/courses?new=1" : "/dashboard/offers/new" },
    { label: "Publish your offer", done: publishedOffers > 0 && published > 0, href: "/dashboard/offers" },
    { label: "Connect Razorpay to get paid", done: razorpayConnected, href: "/dashboard/settings" },
  ];
  const completed = steps.filter((s) => s.done).length;
  const nextIndex = steps.findIndex((s) => !s.done);

  const stats = [
    { label: "Revenue", value: formatInr(revenue._sum.amountInr ?? 0), icon: IndianRupee },
    { label: "Students", value: students, icon: Users },
    { label: "Offers", value: offers, icon: Tag },
    { label: "Courses", value: courses, icon: BookOpen },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      {!razorpayConnected && (
        <section
          aria-labelledby="razorpay-alert"
          className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-900 to-brand-700 p-6 text-white sm:p-8"
        >
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-highlight/20 blur-3xl" />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white/10">
              <TriangleAlert className="h-7 w-7 text-highlight" aria-hidden />
            </span>
            <div className="flex-1">
              <h2 id="razorpay-alert" className="text-xl font-semibold">Important</h2>
              <p className="mt-1 text-brand-100">
                Your Razorpay account is not connected yet. You can build offers and courses now, but you
                need it to publish paid offers and receive payments.
              </p>
            </div>
            <Link href="/dashboard/settings" className={cn(buttonVariants({ variant: "secondary" }), "h-11 px-5 text-base")}>
              Connect Razorpay
            </Link>
          </div>
        </section>
      )}

      <h1 className="mt-8 text-3xl font-semibold tracking-tight">
        Hello {creator.displayName || user.name}, welcome!
      </h1>
      <p className="mt-1 text-muted-foreground">Your teaching journey starts here.</p>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-xl">Let&apos;s get started</CardTitle>
          <p className="text-sm text-muted-foreground">
            {completed} out of {steps.length} steps completed
          </p>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={completed}
            aria-label="Setup progress"
            className="mt-2 h-2 rounded-full bg-muted"
          >
            <div
              className="h-2 rounded-full bg-brand-600 transition-all"
              style={{ width: `${(completed / steps.length) * 100}%` }}
            />
          </div>
        </CardHeader>
        <CardContent>
          <ol className="divide-y divide-border">
            {steps.map((s, i) => (
              <li key={s.label} className="flex items-center gap-4 py-3.5">
                <span
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                    s.done
                      ? "bg-green-500 text-white"
                      : i === nextIndex
                        ? "border-2 border-brand-600 text-brand-700"
                        : "border border-border text-muted-foreground"
                  )}
                >
                  {s.done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
                </span>
                <span className={cn("flex-1", s.done && "text-muted-foreground line-through")}>
                  {s.label}
                </span>
                {!s.done && s.href && (
                  <Link
                    href={s.href}
                    className={cn(
                      "flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-700",
                      i !== nextIndex && "text-muted-foreground"
                    )}
                  >
                    {i === nextIndex ? "Start" : "Open"} <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
        description="When someone buys one of your offers, it will show up here."
      />
    </div>
  );
}
