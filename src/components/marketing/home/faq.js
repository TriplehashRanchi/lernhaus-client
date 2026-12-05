"use client";

import { useState } from "react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";
import { SplitHeading } from "./motion";

// Questions in four groups: pick a group, then open a question. `numbers` comes from the server
// so the answers match how the platform is set up: { commission, holdDays, minPayout }.
function groups({ commission, holdDays, minPayout }) {
  return [
    {
      key: "start",
      label: "Getting started",
      items: [
        {
          q: "Do I need technical skills?",
          a: "No. You can go from sign-up to a live course without writing code or hiring a developer.",
        },
        {
          q: "How quickly can I be live?",
          a: "If your lessons are ready, the same day. Add a course, upload your lessons, set a price and share your link.",
        },
        {
          q: "Can I look around before signing up?",
          a: "Yes. The demo school is open to everyone, with sample courses, students and sales. It is reset every night, so feel free to click anything.",
        },
        {
          q: "What can I put in a lesson?",
          a: "Uploaded video, YouTube videos, PDFs, images, audio and formatted text, plus files for students to download.",
        },
      ],
    },
    {
      key: "features",
      label: "Features",
      items: [
        {
          q: "Can students ask me questions?",
          a: "Yes. Every chapter has its own questions and answers, and your school has a community where you and your students can post.",
        },
        {
          q: "Can I release lessons over time?",
          a: "Yes. Unlock a section a number of days after a student joins, or on a date you choose.",
        },
        {
          q: "Do students get certificates?",
          a: "Yes. You design the certificate once, and students get it with their name on it when they complete the course.",
        },
        {
          q: "Can other people promote my courses?",
          a: "Yes. Turn on affiliates for an offer, and each affiliate gets a referral link and a share of the sales it brings in.",
        },
      ],
    },
    {
      key: "billing",
      label: "Payments",
      items: [
        {
          q: "How do students pay?",
          a: "By UPI, debit or credit card, or net banking, through Razorpay. They get access the moment the payment goes through, and they don’t need an account first.",
        },
        {
          q: "What does it cost?",
          a: `We keep ${commission}% of each paid sale, and the rest is yours. Free courses cost nothing to run.`,
        },
        {
          q: "When do I get my money?",
          a: `Each sale’s earnings can be withdrawn ${holdDays} days after the sale, which leaves time for refunds. Once you have at least ₹${minPayout.toLocaleString("en-IN")} ready, request a payout to your bank account.`,
        },
        {
          q: "Can I sell bundles or offer discounts?",
          a: "Yes. Put several courses in one offer, and create coupon codes with a percentage or a flat amount off.",
        },
      ],
    },
    {
      key: "privacy",
      label: "Privacy & control",
      items: [
        {
          q: "How are my videos protected?",
          a: "Videos play through short-lived links, and only enrolled students can play them. Nothing stops screen recording completely, but this makes casual downloading and link sharing much harder.",
        },
        {
          q: "Is my bank information safe?",
          a: "Your payout details are stored encrypted, and card and UPI payments are handled by Razorpay, so we never see your students’ card details.",
        },
        {
          q: "Can I take a course down?",
          a: "Yes. Publish and unpublish courses whenever you like.",
        },
      ],
    },
  ];
}

export function Faq({ numbers }) {
  const all = groups(numbers);
  const [active, setActive] = useState(all[0].key);
  const group = all.find((g) => g.key === active);

  return (
    <section id="faq" aria-labelledby="faq-heading" className="relative scroll-mt-8 bg-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:px-10 lg:py-[120px]">
        <div>
          <SplitHeading
            id="faq-heading"
            parts={["Got questions?", { text: "We have answers.", className: "text-gradient-brand" }]}
            className="text-[clamp(30px,calc(26.057px+1.5238vw),48px)] font-bold leading-[1.05] tracking-[-0.02em] text-[var(--ink)] max-md:justify-center max-md:text-center"
          />
          <p className="mt-4 text-base text-slate-600 max-md:text-center sm:text-lg">The things teachers ask us most.</p>
          <div role="tablist" aria-label="Question groups" className="mt-8 flex flex-wrap gap-2 max-md:justify-center lg:flex-col lg:items-start">
            {all.map((g) => (
              <button
                key={g.key}
                type="button"
                role="tab"
                aria-selected={g.key === active}
                onClick={() => setActive(g.key)}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-semibold transition",
                  g.key === active ? "bg-[var(--ink)] text-white" : "bg-[var(--sand)] text-slate-600 hover:text-slate-900"
                )}
              >
                {g.label}
              </button>
            ))}
          </div>
        </div>

        <div key={active} role="tabpanel" aria-label={group.label} className="home-soft-fade">
          <Accordion>
            {group.items.map((f, i) => (
              <AccordionItem key={f.q} value={`${active}-${i}`}>
                <AccordionTrigger className="py-5 text-base font-semibold text-[var(--ink)] sm:text-lg">{f.q}</AccordionTrigger>
                <AccordionContent className="text-base text-slate-600">{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
}
