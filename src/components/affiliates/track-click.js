"use client";

import { useEffect } from "react";
import { countAffiliateClick } from "@/app/c/actions";
import { REF_PARAM } from "@/lib/affiliate-meta";

// On an offer page opened through an affiliate link, counts the visit. Shows nothing.
export function TrackAffiliate({ offerId }) {
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get(REF_PARAM);
    if (code) countAffiliateClick(offerId, code).catch(() => {});
  }, [offerId]);
  return null;
}
