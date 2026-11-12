import Link from "next/link";
import { BookOpen, IndianRupee, PlayCircle } from "lucide-react";

const points = [
  { icon: BookOpen, text: "Build a course and go live in under 30 minutes" },
  { icon: IndianRupee, text: "Students pay by UPI, cards or net banking, straight to you" },
  { icon: PlayCircle, text: "Protected video with progress tracking" },
];

export default function AuthShell({ children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-700 to-brand-900 p-12 text-white lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/30 blur-3xl"
        />
        <Link href="/" className="relative text-xl font-semibold tracking-tight">
          Creator Platform
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-4xl font-semibold leading-tight tracking-tight">
            Turn what you know into a course people pay for.
          </h2>
          <ul className="mt-8 space-y-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-brand-100">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-highlight" aria-hidden />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-brand-100/80">
          Made for creators, coaches and educators in India.
        </p>
      </aside>

      <main className="flex flex-col px-4 py-8 sm:px-8">
        <Link
          href="/"
          className="mb-8 text-lg font-semibold tracking-tight text-brand-700 lg:hidden"
        >
          Creator Platform
        </Link>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
          {children}
        </div>
      </main>
    </div>
  );
}
