import { Busy } from "@/components/ui/page-skeletons";
import { StorefrontBodySkeleton } from "@/components/skeletons/editors-public";

// The Storefront tab while it loads: the school's page, inside the student frame (the same negative margins as the page).
export default function Loading() {
  return (
    <Busy className="-mx-4 -my-6 sm:-mx-8 sm:-my-8">
      <StorefrontBodySkeleton />
    </Busy>
  );
}
