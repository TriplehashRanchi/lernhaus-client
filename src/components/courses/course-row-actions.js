"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Archive, MoreHorizontal, RotateCcw, Trash2 } from "lucide-react";
import { deleteCourse, setCourseStatus } from "@/app/dashboard/courses/actions";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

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
            onClick={() => {
              if (window.confirm(`Delete "${title}"? This cannot be undone.`)) {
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
