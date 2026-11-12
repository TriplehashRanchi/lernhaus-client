import { Receipt } from "lucide-react";
import { requireCreator } from "@/lib/auth";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Orders" };

export default async function OrdersPage() {
  await requireCreator("/dashboard/orders");
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-2xl font-semibold tracking-tight">Orders</h1>
      <div className="mt-6">
        <EmptyState
          icon={Receipt}
          title="No orders yet"
          description="Paid and refunded orders for your courses will be listed here."
        />
      </div>
    </div>
  );
}
