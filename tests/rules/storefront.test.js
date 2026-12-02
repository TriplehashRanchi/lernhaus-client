import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { getStorefrontLayout, getStorefrontOffers } from "@/lib/public";
import { cleanSections } from "@/lib/storefront-sections";
import { makeCreator, makeOffer, resetDb } from "../helpers/factory.js";
import { cleanSocialLink, cleanSocialLinks, readSocialLinks } from "@/lib/storefront";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

describe("storefront social links", () => {
  it("turns a handle into a full address", () => {
    expect(cleanSocialLink("instagram", "@sagar")).toEqual({ url: "https://instagram.com/sagar" });
    expect(cleanSocialLink("x", "sagar")).toEqual({ url: "https://x.com/sagar" });
    expect(cleanSocialLink("youtube", "@mychannel")).toEqual({ url: "https://youtube.com/@mychannel" });
  });

  it("adds https and tidies a pasted address", () => {
    expect(cleanSocialLink("website", "example.com/")).toEqual({ url: "https://example.com" });
    expect(cleanSocialLink("website", "http://example.com/learn")).toEqual({ url: "https://example.com/learn" });
  });

  it("keeps blank links blank and rejects nonsense", () => {
    expect(cleanSocialLink("website", "  ")).toEqual({ url: "" });
    expect(cleanSocialLink("website", "not a link").error).toBeTruthy();
    expect(cleanSocialLink("website", "javascript:alert(1)").error).toBeTruthy();
    expect(cleanSocialLink("website", "localhost").error).toBeTruthy();
  });

  it("only accepts the right site for a social network", () => {
    expect(cleanSocialLink("instagram", "https://instagram.com/sagar")).toEqual({ url: "https://instagram.com/sagar" });
    expect(cleanSocialLink("instagram", "https://evil.example/sagar").error).toBeTruthy();
    expect(cleanSocialLink("x", "https://twitter.com/sagar")).toEqual({ url: "https://twitter.com/sagar" });
  });

  it("reports errors per field and keeps the good ones", () => {
    const { links, errors } = cleanSocialLinks({ website: "example.com", instagram: "https://evil.example/x", youtube: "" });
    expect(links).toEqual({ website: "https://example.com" });
    expect(Object.keys(errors)).toEqual(["instagram"]);
  });

  it("the public page only reads known keys with https addresses", () => {
    const shown = readSocialLinks({ website: "https://a.com", x: "http://insecure.com", evil: "https://b.com", instagram: 5 });
    expect(shown.map((s) => s.key)).toEqual(["website"]);
    expect(readSocialLinks(null)).toEqual([]);
  });
});

describe("storefront offers", () => {
  it("lists published offers only, never drafts or archived ones, and not another creator's", async () => {
    const { creator } = await makeCreator();
    const { creator: other } = await makeCreator();
    const live = (await makeOffer(creator, { courses: 2 })).offer;
    const draft = (await makeOffer(creator)).offer;
    const archived = (await makeOffer(creator)).offer;
    await makeOffer(other);
    await db.offer.update({ where: { id: draft.id }, data: { status: "DRAFT" } });
    await db.offer.update({ where: { id: archived.id }, data: { status: "ARCHIVED" } });

    const shown = await getStorefrontOffers(creator.id);
    expect(shown.map((o) => o.id)).toEqual([live.id]);
    expect(shown[0]._count.items).toBe(2);
  });
  it("leaves out offers the creator chose to hide, which still exist and can be shown again", async () => {
    const { creator } = await makeCreator();
    const shown = (await makeOffer(creator)).offer;
    const hidden = (await makeOffer(creator)).offer;
    await db.offer.update({ where: { id: hidden.id }, data: { showOnStorefront: false } });
    expect((await getStorefrontOffers(creator.id)).map((o) => o.id)).toEqual([shown.id]);

    await db.offer.update({ where: { id: hidden.id }, data: { showOnStorefront: true } });
    expect((await getStorefrontOffers(creator.id)).map((o) => o.id).sort()).toEqual([shown.id, hidden.id].sort());
  });

  it("follows the order the creator set, and puts the newest first among equals", async () => {
    const { creator } = await makeCreator();
    const a = (await makeOffer(creator)).offer;
    const b = (await makeOffer(creator)).offer;
    const c = (await makeOffer(creator)).offer;
    // No order set yet: newest first.
    expect((await getStorefrontOffers(creator.id)).map((o) => o.id)).toEqual([c.id, b.id, a.id]);

    await db.offer.update({ where: { id: a.id }, data: { storefrontPosition: 0 } });
    await db.offer.update({ where: { id: b.id }, data: { storefrontPosition: 2 } });
    await db.offer.update({ where: { id: c.id }, data: { storefrontPosition: 1 } });
    expect((await getStorefrontOffers(creator.id)).map((o) => o.id)).toEqual([a.id, c.id, b.id]);
  });
});

describe("text for cards", () => {
  it("keeps a space between paragraphs", async () => {
    const { richToText } = await import("@/lib/rich-text");
    expect(richToText("<p>Masterclass</p><p>Turn your skills</p>")).toBe("Masterclass Turn your skills");
    expect(richToText("<p>One<br>Two</p>")).toBe("One Two");
  });
});

describe("storefront rows", () => {
  it("a creator with no rows gets one row with every listed offer", async () => {
    const { creator } = await makeCreator();
    const a = (await makeOffer(creator)).offer;
    const layout = await getStorefrontLayout(creator.id);
    expect(layout).toHaveLength(1);
    expect(layout[0].title).toBe("Offers");
    expect(layout[0].layout).toBe("CARDS");
    expect(layout[0].offers.map((o) => o.id)).toEqual([a.id]);
    const { creator: empty } = await makeCreator();
    expect(await getStorefrontLayout(empty.id)).toEqual([]);
  });

  it("shows groups in order with their offers in order, and leaves out hidden rows and empty ones", async () => {
    const { creator } = await makeCreator();
    const a = (await makeOffer(creator)).offer;
    const b = (await makeOffer(creator)).offer;
    const c = (await makeOffer(creator)).offer;
    const make = (data) => db.storefrontSection.create({ data: { creatorId: creator.id, ...data } });
    await make({ kind: "OFFERS_GROUP", title: "Bundles", layout: "LIST", position: 0, items: { create: [{ offerId: c.id, position: 0 }, { offerId: a.id, position: 1 }] } });
    await make({ kind: "ALL_OFFERS", title: "Everything", position: 1 });
    await make({ kind: "OFFERS_GROUP", title: "Hidden row", position: 2, visible: false, items: { create: [{ offerId: b.id, position: 0 }] } });
    await make({ kind: "OFFERS_GROUP", title: "Empty row", position: 3 });

    const layout = await getStorefrontLayout(creator.id);
    expect(layout.map((r) => r.title)).toEqual(["Bundles", "Everything"]);
    expect(layout.map((r) => r.layout)).toEqual(["LIST", "CARDS"]);
    expect(layout[0].offers.map((o) => o.id)).toEqual([c.id, a.id]);
    expect(layout[1].offers).toHaveLength(3);
  });

  it("a group lists its offers in its own order, not the main list's", async () => {
    const { creator } = await makeCreator();
    const a = (await makeOffer(creator)).offer;
    const b = (await makeOffer(creator)).offer;
    const c = (await makeOffer(creator)).offer;
    // The main list is newest first: c, b, a. This group wants a, then c.
    await db.storefrontSection.create({
      data: { creatorId: creator.id, kind: "OFFERS_GROUP", title: "Mine", items: { create: [{ offerId: a.id, position: 0 }, { offerId: c.id, position: 1 }] } },
    });
    const layout = await getStorefrontLayout(creator.id);
    expect(layout[0].offers.map((o) => o.id)).toEqual([a.id, c.id]);
    expect(b.id).toBeTruthy();
  });

  it("an offer switched off for the main list still shows in a group that holds it, but an unpublished one never does", async () => {
    const { creator } = await makeCreator();
    const kept = (await makeOffer(creator)).offer;
    const off = (await makeOffer(creator)).offer;
    const draft = (await makeOffer(creator)).offer;
    await db.offer.update({ where: { id: off.id }, data: { showOnStorefront: false } });
    await db.offer.update({ where: { id: draft.id }, data: { status: "DRAFT" } });
    await db.storefrontSection.create({
      data: { creatorId: creator.id, kind: "OFFERS_GROUP", title: "Group", items: { create: [kept.id, off.id, draft.id].map((offerId, position) => ({ offerId, position })) } },
    });
    const layout = await getStorefrontLayout(creator.id);
    // The all-offers row leaves out the switched-off offer; the group does not.
    expect(layout[0].offers.map((o) => o.id).sort()).toEqual([kept.id, off.id].sort());
    await db.storefrontSection.create({ data: { creatorId: creator.id, kind: "ALL_OFFERS", title: "All", position: 5 } });
    const withAll = await getStorefrontLayout(creator.id);
    expect(withAll.find((r) => r.title === "All").offers.map((o) => o.id)).toEqual([kept.id]);
  });

  it("deleting an offer takes it out of the groups without deleting the group", async () => {
    const { creator } = await makeCreator();
    const a = (await makeOffer(creator)).offer;
    const b = (await makeOffer(creator)).offer;
    const section = await db.storefrontSection.create({
      data: { creatorId: creator.id, kind: "OFFERS_GROUP", title: "Group", items: { create: [{ offerId: a.id, position: 0 }, { offerId: b.id, position: 1 }] } },
    });
    await db.offer.delete({ where: { id: a.id } });
    expect(await db.storefrontSectionItem.count({ where: { sectionId: section.id } })).toBe(1);
    expect(await db.storefrontSection.count({ where: { id: section.id } })).toBe(1);
  });
});

describe("checking the rows sent by the editor", () => {
  const own = ["o1", "o2"];

  it("keeps a list layout and treats anything else as cards", () => {
    const { sections } = cleanSections(
      [
        { kind: "OFFERS_GROUP", title: "A", layout: "LIST" },
        { kind: "OFFERS_GROUP", title: "B", layout: "GRID" },
        { kind: "OFFERS_GROUP", title: "C" },
      ],
      own
    );
    expect(sections.map((x) => x.layout)).toEqual(["LIST", "CARDS", "CARDS"]);
  });

  it("keeps the order, trims names and drops offers that are not the creator's", () => {
    const { sections } = cleanSections(
      [
        { kind: "OFFERS_GROUP", title: "  Beginner  ", visible: true, offerIds: ["o2", "stranger", "o1", "o2"] },
        { kind: "ALL_OFFERS", title: "", visible: false },
      ],
      own
    );
    expect(sections).toEqual([
      { kind: "OFFERS_GROUP", title: "Beginner", visible: true, layout: "CARDS", offerIds: ["o2", "o1"] },
      { kind: "ALL_OFFERS", title: "Offers", visible: false, layout: "CARDS", offerIds: [] },
    ]);
  });

  it("refuses a nameless group, a second all-offers row, an unknown type, too many groups and rubbish", () => {
    expect(cleanSections([{ kind: "OFFERS_GROUP", title: "  ", offerIds: [] }], own).error).toBeTruthy();
    expect(cleanSections([{ kind: "ALL_OFFERS" }, { kind: "ALL_OFFERS" }], own).error).toBeTruthy();
    expect(cleanSections([{ kind: "VIDEO", title: "x" }], own).error).toBeTruthy();
    expect(cleanSections(Array.from({ length: 13 }, () => ({ kind: "OFFERS_GROUP", title: "g" })), own).error).toBeTruthy();
    expect(cleanSections("nope", own).error).toBeTruthy();
    expect(cleanSections([], own)).toEqual({ sections: [] });
  });
});
