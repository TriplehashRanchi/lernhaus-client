import Link from "next/link";
import { BookOpen, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireCreator } from "@/lib/auth";
import { formatInr } from "@/lib/money";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/empty-state";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata = { title: "Courses" };

const statusVariant = { DRAFT: "secondary", PUBLISHED: "default", ARCHIVED: "outline" };

export default async function CoursesPage({ searchParams }) {
  const { creator } = await requireCreator("/dashboard/courses");
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  const courses = await db.course.findMany({
    where: {
      creatorId: creator.id,
      ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { enrollments: true, modules: true } } },
  });

  const newButton = (
    <Link href="/dashboard/courses/new" className={buttonVariants({ size: "lg" })}>
      <Plus aria-hidden /> New course
    </Link>
  );

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">Courses</h1>
        {courses.length > 0 && newButton}
      </div>

      <div className="mt-6">
        {courses.length === 0 && q ? (
          <EmptyState
            icon={BookOpen}
            title="No courses match your search"
            description={`Nothing found for "${q}".`}
            action={
              <Link href="/dashboard/courses" className={buttonVariants({ variant: "outline" })}>
                Clear search
              </Link>
            }
          />
        ) : courses.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="Create your first course"
            description="Add a title and price, then build modules and lessons."
            action={newButton}
          />
        ) : (
          <div className="rounded-xl border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Price</TableHead>
                  <TableHead className="text-right">Students</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {courses.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <Link
                        href={`/dashboard/courses/${c.id}`}
                        className="font-medium text-brand-700 hover:underline"
                      >
                        {c.title}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant[c.status]}>{c.status.toLowerCase()}</Badge>
                    </TableCell>
                    <TableCell>{c.priceInr === 0 ? "Free" : formatInr(c.priceInr)}</TableCell>
                    <TableCell className="text-right">{c._count.enrollments}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
