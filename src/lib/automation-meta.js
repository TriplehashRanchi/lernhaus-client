// The automatic emails a creator can switch on: what each one is, its standard wording and the variables
// its text may use. Nothing here touches the database, so the browser can use it too.

export const EMAIL_KINDS = ["PURCHASE_CONFIRMATION", "PURCHASE_DROPOFF", "NOT_STARTED", "COME_BACK", "COURSE_COMPLETED"];

const PERSON = ["name", "email", "phone", "course", "creator"];
// A purchase also has the offer that was bought: {offer} is its name, {course} the course or courses in it.
const PURCHASE = ["name", "email", "phone", "course", "offer", "creator", "amount", "link"];

export const AUTOMATIONS = {
  PURCHASE_CONFIRMATION: {
    slug: "purchase-confirmation",
    title: "Purchase confirmation",
    when: "Right after a student buys or joins for free",
    // Switched off, buyers still get the standard receipt: it holds their way in.
    note: "When this is off, buyers still get the standard receipt with their access link. When it is on, your message replaces the standard greeting. The receipt details and the login button are always added.",
    variables: PURCHASE,
    delay: null,
    defaults: {
      subject: "You're in: {course}",
      body: "<p>Hi {name},</p><p>Thank you for joining <strong>{course}</strong> by {creator}. We are happy to have you here.</p>",
      buttonText: "Start learning",
      delay: 0,
    },
  },
  PURCHASE_DROPOFF: {
    slug: "purchase-drop-off",
    title: "Purchase drop-off reminder",
    when: "Someone starts checkout and does not pay",
    note: "Sent once to each person for each offer, and only after checking that they really did not pay.",
    variables: PURCHASE,
    delay: { unit: "hour", min: 1, max: 72, label: "Send it this many hours after they left" },
    defaults: {
      subject: "You left {offer} behind",
      body: "<p>Hi {name},</p><p>You were about to join <strong>{offer}</strong> by {creator}, but the payment did not finish. Your place is still open.</p>",
      buttonText: "Complete your purchase",
      delay: 3,
    },
  },
  NOT_STARTED: {
    slug: "not-started",
    title: "Not started yet",
    when: "A student has not finished any lesson",
    note: "Sent once per student per course, to students who join after you switch this on.",
    variables: [...PERSON, "link"],
    delay: { unit: "day", min: 1, max: 60, label: "Send it this many days after they join" },
    defaults: {
      subject: "{name}, your first lesson is waiting",
      body: "<p>Hi {name},</p><p>You joined <strong>{course}</strong> but have not started yet. The first lesson is a good place to begin.</p>",
      buttonText: "Start the first lesson",
      delay: 3,
    },
  },
  COME_BACK: {
    slug: "come-back",
    title: "Come back",
    when: "A student started, then stopped",
    note: "Sent once per student per course. Students whose next lesson is still locked are not reminded.",
    variables: [...PERSON, "link"],
    delay: { unit: "day", min: 1, max: 60, label: "Send it this many days after their last finished lesson" },
    defaults: {
      subject: "Pick up {course} where you left off",
      body: "<p>Hi {name},</p><p>You were doing well in <strong>{course}</strong>. Your next lesson is ready when you are.</p>",
      buttonText: "Continue learning",
      delay: 7,
    },
  },
  COURSE_COMPLETED: {
    slug: "course-completed",
    title: "Course completed",
    when: "A student finishes every lesson",
    note: "Sent once per student per course.",
    variables: [...PERSON, "link"],
    delay: null,
    defaults: {
      subject: "Congratulations on finishing {course}",
      body: "<p>Hi {name},</p><p>You finished <strong>{course}</strong>. That took real effort. Well done.</p><p>— {creator}</p>",
      buttonText: "View your course",
      delay: 0,
    },
  },
};

export const kindFromSlug = (slug) => EMAIL_KINDS.find((k) => AUTOMATIONS[k].slug === slug) ?? null;

export const SUBJECT_MAX = 150;
export const BODY_MAX = 20_000;
export const BUTTON_MAX = 40;
export const FROM_NAME_MAX = 60;

// Made-up values for the preview and for test emails.
export const SAMPLE_VARS = {
  name: "Asha",
  email: "asha@example.com",
  phone: "9876543210",
  course: "Photography Basics",
  offer: "Photography Bundle",
  creator: "Your name",
  amount: "₹999",
  link: "https://example.com/learn",
};

export const SAMPLE_RECEIPT = [
  ["Offer", "Photography Bundle"],
  ["Amount", "₹999"],
  ["Date", "November 26, 2026"],
  ["Reference", "pay_sample123"],
];
