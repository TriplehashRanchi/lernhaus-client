import { Medal } from "@/components/gamification/medal";
import { PointCoin } from "@/components/gamification/point-coin";
import { BADGE_COLLECTION } from "@/lib/gamification-meta";
import { cn } from "@/lib/utils";

// The little picture beside a number of points: a built-in one, or the creator's upload.
export function PointIcon({ icon, className = "h-8 w-8" }) {
  if (icon?.startsWith("http")) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={icon} alt="" className={cn("shrink-0 rounded-full object-cover", className)} />;
  }
  return <PointCoin icon={icon} className={cn("shrink-0", className)} />;
}

// A badge: a ready-made medal in its colour, or the creator's upload.
export function BadgeIcon({ icon, className = "h-16 w-16" }) {
  if (icon?.startsWith("http")) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={icon} alt="" className={cn("shrink-0 rounded-full object-cover", className)} />;
  }
  const shades = BADGE_COLLECTION.find((b) => b.id === icon) ?? BADGE_COLLECTION[0];
  return <Medal shades={shades} className={cn("shrink-0", className)} />;
}
