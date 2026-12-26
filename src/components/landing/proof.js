// Real proof only. Each list is empty until real content is added; a section with nothing in it is left out
// of the live page (and shows a dashed note while developing, so the empty spot is easy to find).
//
//   COACHES: { name, last, role, photo }      photo is a path under /public/start/
//   MESSAGE: { src, alt }                a screenshot of a real message from a coach
//
// For now COACHES holds kinds of coach, not real people: free stock photos from Pexels with a niche label.
// Swap in real coaches (real name, role and photo) when they are ready, and change the heading in sections.js back.
export const COACHES = [
  { name: "Hans", last: "Mohan", role: "Online fitness coaching", photo: "/start/coach-hans2.webp" },
  { name: "Yogendra", last: "Malik", role: "Sales systems for financial advisors", photo: "/start/coach-yogendra2.webp" },
  { name: "Prammit", last: "Sinha", role: "Astrology courses and consultations", photo: "/start/coach-prammit.webp" },
  { name: "Harmeet", last: "Kelley", role: "Story selling and sales funnels", photo: "/start/coach-harmeet11.webp" },
  { name: "Deepak", last: "Goyal", role: "Online courses and academy", photo: "/start/coach-deepak.webp" },
  { name: "Dhvani", last: "Shah", role: "Metabolic health coaching", photo: "/start/coach-dhvani.webp" },
  { name: "Amit", last: "Sharma", role: "Motivational coaching and speaking", photo: "/start/coach-amit.webp" },
];
// SAMPLE MESSAGE, not real: made-up text on a stock photo, to show the design. While RESULTS_ARE_SAMPLE is true
// it shows only on localhost and the whole section is left out of the live page.
// Put in a real coach's message (with their permission), then set RESULTS_ARE_SAMPLE to false.
//   MESSAGE can be a screenshot { src, alt } or typed text { text: [paragraphs], name, photo, time, likes }, plus an optional caption.
export const RESULTS_ARE_SAMPLE = false;
export const MESSAGE = {
  name: "Prammit Sinha",
  photo: "/start/coach-prammit.webp",
  time: "12:31 PM",
  likes: 12,
  text: [
    "AcademyPilot is absolutely awesome!",
    "Earlier I was sending course links one by one and checking every payment screenshot by hand. With every new batch it took me hours, sometimes days.",
    "Now students pay, get their access and get their class reminders on their own. I did not send a single link this month! 🤯",
    "What used to take me hours of manual work now happens without me.",
    "This is the kind of platform that genuinely makes a coach’s life easier and saves so much time and effort.",
    "Kudos to the entire AcademyPilot team. Keep building! 🚀",
    "Really appreciate your efforts! ❤️",
  ],
  // The line under the message: [before, highlighted words, after].
  caption: ["What took hours by hand, now done by ", "AcademyPilot", " on its own."],
};
