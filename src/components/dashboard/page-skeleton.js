import { DashboardPageSkeleton } from "@/components/ui/page-skeletons";

// Shown while a dashboard page loads. Each section has its own loading.js that re-exports this,
// because instant navigation needs a loading boundary at every segment that changes.
export default function DashboardPageLoading() {
  return <DashboardPageSkeleton />;
}
