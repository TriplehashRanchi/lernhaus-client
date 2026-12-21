// The automatic emails a creator can switch on: what each one is, its standard wording and the variables
// its text may use. Nothing here touches the database, so the browser can use it too.

export const EMAIL_KINDS = [
  "PURCHASE_CONFIRMATION",
  "PURCHASE_DROPOFF",
  "PURCHASE_FAILED",
  "NOT_STARTED",
  "COME_BACK",
  "PROGRESS_10",
  "PROGRESS_50",
  "COURSE_COMPLETED",
  "WORKSHOP_SCHEDULED",
  "WORKSHOP_RECURRING",
  "WORKSHOP_RESCHEDULED",
  "WORKSHOP_CANCELLED",
  "WORKSHOP_REMIND_24H",
  "WORKSHOP_REMIND_30M",
  "WORKSHOP_REMIND_15M",
  "WORKSHOP_FOLLOWUP",
];

const PERSON = ["name", "email", "phone", "course", "creator"];
// A purchase also has the offer that was bought: {offer} is its name, {course} the course or courses in it.
const PURCHASE = ["name", "email", "phone", "course", "offer", "creator", "amount", "link"];
// A workshop: {workshop} is its title, {date} and {time} the session (in the workshop's own time zone), {duration} how long it lasts.
const WORKSHOP = ["name", "email", "phone", "creator", "workshop", "date", "time", "duration", "link"];

// Workshop emails go to the people who could join: buyers of an offer the workshop is linked to.
const WHO = "It goes to everyone who can join the workshop (buyers of the offers linked to it) and is sent once to each person.";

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
  PURCHASE_FAILED: {
    slug: "purchase-failed",
    title: "Failed purchase reminder",
    when: "Someone's payment is declined and they do not try again",
    note: "Sent once to each person for each offer, only when the payment really failed and they have not paid since. If you switch this on, the drop-off reminder is not also sent for a failed payment.",
    variables: PURCHASE,
    delay: { unit: "hour", min: 1, max: 72, label: "Send it this many hours after the payment failed" },
    defaults: {
      subject: "Your payment for {offer} did not go through",
      body: "<p>Hi {name},</p><p>Your payment for <strong>{offer}</strong> by {creator} did not go through, so you have not been charged. You can try again with the button below.</p>",
      buttonText: "Try again",
      delay: 1,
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
  PROGRESS_10: {
    slug: "progress-10",
    title: "10% of the course completed",
    when: "A student finishes the first tenth of a course",
    note: "Sent once per student per course, when their progress reaches 10% after you switch this on.",
    variables: [...PERSON, "link"],
    delay: null,
    defaults: {
      subject: "Great start on {course}, {name}",
      body: "<p>Hi {name},</p><p>You have finished the first part of <strong>{course}</strong>. The hardest bit is starting, and you have done it. Keep going.</p>",
      buttonText: "Continue learning",
      delay: 0,
    },
  },
  PROGRESS_50: {
    slug: "progress-50",
    title: "50% of the course completed",
    when: "A student is halfway through a course",
    note: "Sent once per student per course, when their progress reaches 50% after you switch this on.",
    variables: [...PERSON, "link"],
    delay: null,
    defaults: {
      subject: "You are halfway through {course}",
      body: "<p>Hi {name},</p><p>You are halfway through <strong>{course}</strong>. Well done. The rest is waiting for you.</p>",
      buttonText: "Continue learning",
      delay: 0,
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

// Workshop emails. The three reminders and the follow-up are timed from each session; the other four go out
// when the creator schedules, moves or cancels a workshop.
AUTOMATIONS.WORKSHOP_SCHEDULED = {
  slug: "workshop-scheduled",
  title: "New workshop scheduled",
  when: "You schedule a one-off workshop",
  note: WHO,
  variables: WORKSHOP,
  delay: null,
  defaults: {
    subject: "New workshop: {workshop}",
    body: "<p>Hi {name},</p><p>{creator} has scheduled a live workshop, <strong>{workshop}</strong>, on {date} at {time}. It lasts {duration}.</p><p>Save the date. We will remind you before it starts.</p>",
    buttonText: "See the workshop",
    delay: 0,
  },
};
AUTOMATIONS.WORKSHOP_RECURRING = {
  slug: "workshop-recurring",
  title: "New recurring workshop scheduled",
  when: "You schedule a workshop that repeats",
  note: `${WHO} One email covers the whole series.`,
  variables: [...WORKSHOP, "schedule"],
  delay: null,
  defaults: {
    subject: "New workshop series: {workshop}",
    body: "<p>Hi {name},</p><p>{creator} has scheduled a series of live workshops, <strong>{workshop}</strong>. {schedule}.</p><p>The first one is on {date} at {time} and lasts {duration}.</p>",
    buttonText: "See the workshop",
    delay: 0,
  },
};
AUTOMATIONS.WORKSHOP_RESCHEDULED = {
  slug: "workshop-rescheduled",
  title: "Workshop rescheduled",
  when: "You change the start time of a workshop",
  note: `${WHO} Changing only the title or the link does not send it.`,
  variables: [...WORKSHOP, "oldDate", "oldTime"],
  delay: null,
  defaults: {
    subject: "{workshop} has a new time",
    body: "<p>Hi {name},</p><p>The workshop <strong>{workshop}</strong> has moved. It was on {oldDate} at {oldTime}. The new time is <strong>{date} at {time}</strong>.</p>",
    buttonText: "See the workshop",
    delay: 0,
  },
};
AUTOMATIONS.WORKSHOP_CANCELLED = {
  slug: "workshop-cancelled",
  title: "Workshop cancelled",
  when: "You delete a workshop or one of its sessions that has not happened yet",
  note: WHO,
  variables: WORKSHOP.filter((v) => v !== "link"),
  delay: null,
  defaults: {
    subject: "{workshop} is cancelled",
    body: "<p>Hi {name},</p><p>We are sorry: the workshop <strong>{workshop}</strong> planned for {date} at {time} has been cancelled.</p><p>— {creator}</p>",
    buttonText: "See my workshops",
    delay: 0,
  },
};
const reminder = (slug, title, when, subject, lead, buttonText) => ({
  slug,
  title,
  when,
  note: "Sent once to each person for each session, to everyone who can join. It is sent by a check that runs every 15 minutes, so it can arrive up to 15 minutes later than the exact time.",
  variables: WORKSHOP,
  delay: null,
  defaults: { subject, body: `<p>Hi {name},</p><p>${lead}</p>`, buttonText, delay: 0 },
});
AUTOMATIONS.WORKSHOP_REMIND_24H = reminder(
  "workshop-reminder-24-hours",
  "Reminder 24 hours before a workshop",
  "24 hours before each session",
  "Tomorrow: {workshop}",
  "Your workshop <strong>{workshop}</strong> is tomorrow, {date} at {time}. It lasts {duration}.",
  "See the workshop"
);
AUTOMATIONS.WORKSHOP_REMIND_30M = reminder(
  "workshop-reminder-30-minutes",
  "Reminder 30 minutes before a workshop",
  "30 minutes before each session",
  "{workshop} starts in 30 minutes",
  "Your workshop <strong>{workshop}</strong> starts at {time}. Get ready to join.",
  "Join the workshop"
);
AUTOMATIONS.WORKSHOP_REMIND_15M = reminder(
  "workshop-reminder-15-minutes",
  "Reminder 15 minutes before a workshop",
  "15 minutes before each session",
  "{workshop} starts in 15 minutes",
  "<strong>{workshop}</strong> starts at {time}. The join button is open now.",
  "Join the workshop"
);
AUTOMATIONS.WORKSHOP_FOLLOWUP = {
  slug: "workshop-follow-up",
  title: "Email after a workshop",
  when: "15 minutes after each session ends",
  note: "Sent once to each person for each session, to everyone who can join. It is sent by a check that runs every 15 minutes, so it can arrive a little later.",
  variables: WORKSHOP,
  delay: null,
  defaults: {
    subject: "Thank you for joining {workshop}",
    body: "<p>Hi {name},</p><p>Thank you for being part of <strong>{workshop}</strong>. We hope it was useful. Your other workshops are listed below.</p><p>— {creator}</p>",
    buttonText: "See my workshops",
    delay: 0,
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
  workshop: "Live Q&A with your coach",
  date: "Dec 15, 2026",
  time: "7:00 PM IST",
  duration: "1 hour",
  schedule: "Every week on Tue, Thu · 10 sessions",
  oldDate: "Dec 12, 2026",
  oldTime: "6:00 PM IST",
};

export const SAMPLE_RECEIPT = [
  ["Offer", "Photography Bundle"],
  ["Amount", "₹999"],
  ["Date", "November 26, 2026"],
  ["Reference", "pay_sample123"],
];
