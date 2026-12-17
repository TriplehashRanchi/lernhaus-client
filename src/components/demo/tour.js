"use client";

import { useCallback, useEffect, useRef } from "react";
import "driver.js/dist/driver.css";

const DONE_KEY = "demo-tour-done";

// One sentence each, written for someone deciding whether to buy the platform.
const STEPS = [
  { tour: "home", title: "Get started", text: "This checklist walks a new creator from an empty school to a first sale." },
  { tour: "courses", title: "Courses", text: "Build lessons with video, text and quizzes, then group them into courses." },
  { tour: "offers", title: "Offers and payment pages", text: "Price a course or bundle once and get a ready-made payment page for it." },
  { tour: "storefront", title: "Storefront", text: "Your public school page, in your own brand, where students find what you sell." },
  { tour: "community", title: "Community and chat", text: "Give students a place to ask questions, share progress and talk to each other." },
  { tour: "certificates", title: "Certificates", text: "Students earn a certificate when they finish, which they can share anywhere." },
  { tour: "gamification", title: "Points, badges and leaderboard", text: "Reward progress with points and badges so students keep coming back." },
  { tour: "leads", title: "Leads and calling", text: "Collect enquiries, give them to your team, log calls and follow-ups, and tag them to find them later." },
  { tour: "students", title: "Students", text: "See everyone enrolled and how far each of them has got." },
  { tour: "earnings", title: "Orders and earnings", text: "Track every sale and what you have earned, with payouts to your bank." },
];

function isShown(el) {
  return el.getClientRects().length > 0;
}

// Only the demo creator sees this. driver.js would show a step whose target is missing as a floating box
// in the middle of the page, so steps without a visible target are dropped before the tour starts.
export function DemoTour() {
  const active = useRef(null);
  const leaving = useRef(false);

  const start = useCallback(async () => {
    const { driver } = await import("driver.js");
    if (leaving.current) return;
    active.current?.destroy();
    const steps = STEPS.flatMap((s) => {
      const element = document.querySelector(`[data-tour="${s.tour}"]`);
      if (!element || !isShown(element)) return [];
      return [{ element, popover: { title: s.title, description: s.text } }];
    });
    if (steps.length === 0) return;
    const tour = driver({
      showProgress: true,
      allowClose: true,
      nextBtnText: "Next",
      prevBtnText: "Back",
      doneBtnText: "Done",
      steps,
      // Runs when the tour finishes and when it is closed.
      onDestroyed: () => {
        if (!leaving.current) localStorage.setItem(DONE_KEY, "1");
        if (active.current === tour) active.current = null;
      },
    });
    active.current = tour;
    tour.drive();
  }, []);

  useEffect(() => {
    leaving.current = false;
    if (!localStorage.getItem(DONE_KEY)) start();
    return () => {
      leaving.current = true;
      active.current?.destroy();
      active.current = null;
    };
  }, [start]);

  return (
    <button
      type="button"
      onClick={start}
      className="fixed bottom-4 right-4 z-40 hidden rounded-full md:block bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
    >
      Take the tour
    </button>
  );
}
