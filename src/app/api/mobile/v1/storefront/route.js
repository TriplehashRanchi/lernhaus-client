import { getPublicCreator, getStorefrontLayout } from "@/lib/public";
import { readSocialLinks } from "@/lib/storefront";
import { fail, json, mobileUser } from "@/lib/mobile-api";

// GET ?slug=<school>: the school's storefront as the website shows it (/c/<slug>): who they are, their social links
// and the rows of offers they arranged, each row as CARDS (a row that scrolls sideways) or a LIST. Buying happens on
// the website, so an offer only carries what a card shows plus the slug the app opens. Returns { creator, sections }.
export async function GET(request) {
  const who = await mobileUser(request);
  if (who.response) return who.response;
  const slug = new URL(request.url).searchParams.get("slug")?.trim().toLowerCase();
  if (!slug) return fail("Which storefront?", 400);
  const creator = await getPublicCreator(slug);
  if (!creator) return fail("This storefront was not found.", 404);
  const sections = await getStorefrontLayout(creator.id);
  return json({
    creator: {
      slug: creator.slug,
      displayName: creator.displayName,
      tagline: creator.tagline ?? "",
      bio: creator.bio ?? "",
      avatarUrl: creator.avatarUrl ?? null,
      coverUrl: creator.coverUrl ?? null,
      links: readSocialLinks(creator.socialLinks),
    },
    sections: sections.map((s) => ({
      id: s.id,
      title: s.title,
      layout: s.layout,
      offers: s.offers.map((o) => ({
        id: o.id,
        slug: o.slug,
        title: o.title,
        coverUrl: o.coverUrl ?? null,
        type: o.type,
        priceInr: o.priceInr,
        compareAtPriceInr: o.compareAtPriceInr ?? null,
      })),
    })),
  });
}
