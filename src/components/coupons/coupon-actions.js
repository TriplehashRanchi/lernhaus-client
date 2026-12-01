"use client";

import { Pause, Play, Trash2 } from "lucide-react";
import { deleteCoupon, setCouponActive } from "@/app/dashboard/coupons/actions";
import { useRunner } from "@/components/courses/use-runner";
import { askConfirm } from "@/components/confirm";

// Pause / resume, and delete (only for coupons nobody has used).
export function CouponActions({ coupon }) {
  const { run, pending } = useRunner();
  const btn = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium hover:bg-muted disabled:opacity-50";
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(() => setCouponActive(coupon.id, !coupon.active), { success: coupon.active ? "Coupon paused" : "Coupon resumed" })}
        className={btn}
      >
        {coupon.active ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
        {coupon.active ? "Pause" : "Resume"}
      </button>
      {coupon.usedCount === 0 && (
        <button
          type="button"
          disabled={pending}
          aria-label={`Delete coupon ${coupon.code}`}
          onClick={async () => {
            if (await askConfirm({ title: "Delete coupon", message: `Are you sure you want to delete the coupon ${coupon.code}?` })) run(() => deleteCoupon(coupon.id), { success: "Coupon deleted" });
          }}
          className={`${btn} text-destructive`}
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
