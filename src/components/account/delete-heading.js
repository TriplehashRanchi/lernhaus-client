import Link from "next/link";
import { ChevronRight } from "lucide-react";

// The Delete account page's breadcrumb (My account > Delete account) and title.
export function DeleteHeading() {
  return (
    <div>
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[15px]">
        <Link href="/learn/account" className="text-slate-500 hover:text-slate-900">
          My account
        </Link>
        <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
        <span className="font-medium text-slate-900">Delete account</span>
      </nav>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight">Delete account</h1>
    </div>
  );
}
