// Real proof only. Each list is empty until real content is added; a section with nothing in it is left out
// of the live page (and shows a dashed note while developing, so the empty spot is easy to find).
//
//   COACHES: { name, last, role, photo }      photo is a path under /public/start/
//   STATS:   { value, label }            e.g. { value: "500+", label: "Coaches" }
//   RESULTS: { name, role, photo, result, quote }
//   MESSAGE: { src, alt }                a screenshot of a real message from a coach
//
// For now COACHES holds kinds of coach, not real people: free stock photos from Pexels with a niche label.
// Swap in real coaches (real name, role and photo) when they are ready, and change the heading in sections.js back.
export const COACHES = [
  { name: "Yoga", last: "teachers", role: "Classes and courses", photo: "/start/face-yoga.webp" },
  { name: "Business", last: "coaches", role: "Cohorts and masterclasses", photo: "/start/face-business.webp" },
  { name: "Fitness", last: "coaches", role: "Programs and challenges", photo: "/start/face-fitness.webp" },
  { name: "Astrology", last: "teachers", role: "Courses and consultations", photo: "/start/face-astrology.webp" },
  { name: "Exam", last: "mentors", role: "Batches and test series", photo: "/start/face-exam.webp" },
  { name: "Content", last: "creators", role: "Courses and memberships", photo: "/start/face-creator.webp" },
  { name: "Career", last: "coaches", role: "Workshops and 1:1 sessions", photo: "/start/face-coach-career.webp" },
  { name: "Cooking", last: "teachers", role: "Recipes and live classes", photo: "/start/face-cooking.webp" },
];
// SAMPLE NUMBERS, not real. While STATS_ARE_SAMPLE is true they show only on localhost and are left out of the
// live page. Put in the real numbers, then set STATS_ARE_SAMPLE to false.
export const STATS_ARE_SAMPLE = true;
export const STATS = [
  { value: "500+", label: "coaches and creators on AcademyPilot" },
  { value: "50,000+", label: "students learning" },
  { value: "₹5 Cr+", label: "earned by our coaches" },
  { value: "Since 2024", label: "built in India" },
];
// SAMPLE RESULTS AND MESSAGE, not real: made-up figures on stock photos, to show the design. While
// RESULTS_ARE_SAMPLE is true they show only on localhost and the whole section is left out of the live page.
// Put in real coaches (with their permission), then set RESULTS_ARE_SAMPLE to false.
//   MESSAGE can be a screenshot { src, alt } or typed text { text: [paragraphs], name, photo, time, likes }, plus an optional caption.
export const RESULTS_ARE_SAMPLE = true;
export const RESULTS = [
  { name: "Coach name", role: "Yoga teacher", photo: "/start/face-yoga.webp", result: "₹3 L in the first month", quote: "Started with one course and a small WhatsApp group." },
  { name: "Coach name", role: "Business coach", photo: "/start/face-business.webp", result: "1,200 students in one place", quote: "Moved from five tools to one academy." },
  { name: "Coach name", role: "Fitness coach", photo: "/start/face-fitness.webp", result: "10 hours saved every week", quote: "No more sending links and checking payment screenshots." },
];
export const MESSAGE = {
  name: "Coach name here",
  photo: "/start/face-fitness.webp",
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
