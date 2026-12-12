import Link from "next/link";
import { BookOpen, Layers, MessagesSquare } from "lucide-react";
import { StoreIcon } from "@/components/dashboard/store-icon";
import { StorefrontCopy } from "@/components/storefront/storefront-copy";

// The dashboard's "start here" cards: create an offer, share the storefront, build a course, start a community.

const button = "inline-flex h-11 w-fit items-center rounded-lg px-5 text-[15px] font-semibold transition";

function Title({ icon: Icon, children }) {
  return (
    <div className="flex items-center gap-3.5">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-muted text-slate-700">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <h2 className="text-xl font-semibold tracking-tight">{children}</h2>
    </div>
  );
}

// A card with a title, a few words and one button at the bottom.
function ProductCard({ icon, title, text, href, action }) {
  return (
    <section className="flex flex-col rounded-xl bg-card p-6">
      <Title icon={icon}>{title}</Title>
      <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">{text}</p>
      <div className="mt-auto pt-8">
        <Link href={href} className={`${button} bg-brand-50 text-brand-700 hover:bg-brand-100`}>
          {action}
        </Link>
      </div>
    </section>
  );
}

// `show` says which cards this person may use (a team member sees only their modules).
export function StartCards({ link, show }) {
  const { offers, storefront, courses, community } = show;
  if (!offers && !storefront && !courses && !community) return null;
  return (
    <div className="space-y-6">
      {(offers || storefront) && (
        <div className={offers && storefront ? "grid grid-cols-1 gap-4 lg:grid-cols-2" : "grid grid-cols-1 gap-4"}>
          {offers && (
            <section className="flex flex-col rounded-xl bg-card p-6">
              <Title icon={Layers}>Create an offer</Title>
              <p className="mt-4 text-[15px] leading-relaxed text-muted-foreground">
                An offer is what you sell: a payment page with your price. Link courses to it, and everyone who buys gets access to all of them.
              </p>
              <div className="mt-auto pt-8">
                <Link href="/dashboard/offers/new" className={`${button} bg-primary text-white hover:bg-brand-700`}>
                  Start building
                </Link>
              </div>
            </section>
          )}
          {storefront && (
            <section className="flex flex-col rounded-xl bg-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Title icon={StoreIcon}>Manage your storefront</Title>
                <Link href="/dashboard/storefront/edit" className={`${button} bg-muted hover:bg-slate-200`}>
                  Edit storefront
                </Link>
              </div>
              <p className="mt-4 text-[15px] text-muted-foreground">Your public page with all your offers. Share this link anywhere.</p>
              <div className="mt-auto pt-8">
                <StorefrontCopy link={link} />
              </div>
            </section>
          )}
        </div>
      )}

      {(courses || community) && (
        <div>
          <h2 className="mb-3 text-xl font-semibold tracking-tight">Create digital products</h2>
          <div className={courses && community ? "grid grid-cols-1 gap-4 lg:grid-cols-2" : "grid grid-cols-1 gap-4"}>
            {courses && (
              <ProductCard
                icon={BookOpen}
                title="Build a course"
                text="Put together videos, text and files. Arrange lessons into sections, offer free previews and release them on your own schedule."
                href="/dashboard/courses?new=1"
                action="Start building"
              />
            )}
            {community && (
              <ProductCard
                icon={MessagesSquare}
                title="Start your community"
                text="Open channels with a feed, a chat or both. Choose who is in each one, post updates and message your students directly."
                href="/dashboard/community"
                action="Open community"
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
