"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "@/components/toast";
import { Archive, Eye, MoreHorizontal, RotateCcw, Trash2 } from "lucide-react";
import { deleteCourse, setCourseStatus } from "@/app/dashboard/courses/actions";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { askConfirm } from "@/components/confirm";

export function CourseMenu({ id, title, status, canDelete }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function run(fn, success) {
    startTransition(async () => {
      try {
        const res = await fn();
        if (!res?.ok) {
          toast.error(res?.error ?? "Something went wrong.");
          return;
        }
        toast.success(success);
        router.refresh();
      } catch {
        toast.error("Network problem. Please try again.");
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`More actions for ${title}`}
        disabled={pending}
        className={cn(buttonVariants({ variant: "outline", size: "icon" }), "h-10 w-10")}
      >
        <MoreHorizontal aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem render={<Link href={`/dashboard/courses/${id}/preview`} />}>
          <Eye aria-hidden /> View as student
        </DropdownMenuItem>
        {status === "ARCHIVED" ? (
          <DropdownMenuItem onClick={() => run(() => setCourseStatus(id, "DRAFT"), "Course restored to drafts")}>
            <RotateCcw aria-hidden /> Restore
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onClick={() => run(() => setCourseStatus(id, "ARCHIVED"), "Course archived")}>
            <Archive aria-hidden /> Archive
          </DropdownMenuItem>
        )}
        {canDelete && (
          <DropdownMenuItem
            variant="destructive"
            onClick={async () => {
              if (await askConfirm({ title: "Delete course", message: `Are you sure you want to delete the course "${title}"?` })) {
                run(() => deleteCourse(id), "Course deleted");
              }
            }}
          >
            <Trash2 aria-hidden /> Delete
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
