import { AffiliateTabs } from "@/components/affiliates/shared";

// The title and tabs shared by the four affiliate pages.
export default function AffiliatesLayout({ children }) {
  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <h1 className="text-2xl font-semibold tracking-tight">Affiliates</h1>
      <AffiliateTabs />
      {children}
    </div>
  );
}
