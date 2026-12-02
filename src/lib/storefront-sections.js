// The blocks of a storefront: the default row with every listed offer, and any number of named rows of chosen offers.

export const MAX_GROUPS = 12;
export const MAX_OFFERS_IN_GROUP = 50;
export const GROUP_TITLE_MAX = 60;
export const DEFAULT_TITLE = "Offers";

// Checks what the editor sends and returns { sections } in the order given, or { error }. `ownOfferIds` are the ids of
// the creator's own offers: anything else in a group is dropped, so nobody can list another creator's offer.
export function cleanSections(input, ownOfferIds) {
  if (!Array.isArray(input)) return { error: "The sections could not be read. Refresh the page and try again." };
  const own = new Set(ownOfferIds);
  const sections = [];
  let all = 0;
  let groups = 0;

  for (const raw of input) {
    const kind = raw?.kind;
    if (kind !== "ALL_OFFERS" && kind !== "OFFERS_GROUP") return { error: "A section has an unknown type." };
    const title = String(raw.title ?? "").trim().slice(0, GROUP_TITLE_MAX);
    const visible = raw.visible !== false;
    // How the offers are laid out: cards in a scrolling row, or one per line.
    const layout = raw.layout === "LIST" ? "LIST" : "CARDS";

    if (kind === "ALL_OFFERS") {
      if (++all > 1) return { error: "There can only be one row with all your offers." };
      sections.push({ kind, title: title || DEFAULT_TITLE, visible, layout, offerIds: [] });
      continue;
    }

    if (++groups > MAX_GROUPS) return { error: `You can have up to ${MAX_GROUPS} groups.` };
    if (!title) return { error: "Give every group a name." };
    const ids = Array.isArray(raw.offerIds) ? raw.offerIds.map(String) : [];
    const offerIds = [...new Set(ids)].filter((id) => own.has(id)).slice(0, MAX_OFFERS_IN_GROUP);
    sections.push({ kind, title, visible, layout, offerIds });
  }
  return { sections };
}
