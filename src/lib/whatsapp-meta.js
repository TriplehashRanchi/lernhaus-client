// WhatsApp automation: the events a school can send a message for, and the rules for the templates it writes.
// Nothing here touches the database, so the browser can use it too.
//
// A template is a message with blanks like {{name}}. WhatsApp must approve the wording before it can be sent,
// and an approved template can't be edited. Each template is written for one event, which decides its blanks.

const PURCHASE = ["name", "email", "phone", "course", "offer", "creator", "amount", "link"];
const COURSE = ["name", "email", "phone", "course", "creator", "link"];
const WORKSHOP = ["name", "email", "phone", "creator", "workshop", "date", "time", "duration", "link"];

// kind: the same word as the automatic email it goes with (src/lib/automation-meta.js).
export const WHATSAPP_EVENTS = {
  PURCHASE_CONFIRMATION: { title: "Purchase confirmation", when: "Right after a student buys or joins for free", variables: PURCHASE },
  PURCHASE_DROPOFF: { title: "Incomplete order", when: "3 hours after someone starts checkout and does not pay", variables: PURCHASE },
  PURCHASE_FAILED: { title: "Failed order", when: "1 hour after someone's payment is declined", variables: PURCHASE },
  REFUND_PROCESSED: { title: "Refund processed", when: "Right after an order is refunded", variables: ["name", "email", "phone", "offer", "creator", "amount"] },
  PROGRESS_10: { title: "10% of the course completed", when: "A student finishes the first tenth of a course", variables: COURSE },
  PROGRESS_50: { title: "50% of the course completed", when: "A student is halfway through a course", variables: COURSE },
  COURSE_COMPLETED: { title: "Course completed", when: "A student finishes every lesson", variables: COURSE },
  // {{link}} opens the certificate itself.
  CERTIFICATE_READY: { title: "Certificate ready", when: "A student earns the certificate of a course", variables: COURSE },
  WORKSHOP_SCHEDULED: { title: "Workshop creation", when: "You schedule a workshop", variables: WORKSHOP },
  WORKSHOP_RESCHEDULED: { title: "Workshop rescheduled", when: "You change the start time of a workshop", variables: [...WORKSHOP, "old_date", "old_time"] },
  WORKSHOP_CANCELLED: { title: "Workshop cancelled", when: "You delete a workshop or one of its upcoming sessions", variables: WORKSHOP.filter((v) => v !== "link") },
  WORKSHOP_REMIND_24H: { title: "24 hours before workshop", when: "A day before each session starts", variables: WORKSHOP },
  WORKSHOP_REMIND_30M: { title: "30 mins before workshop", when: "30 minutes before each session starts", variables: WORKSHOP },
  WORKSHOP_REMIND_15M: { title: "15 mins before workshop", when: "15 minutes before each session starts", variables: WORKSHOP },
  WORKSHOP_FOLLOWUP: { title: "15 mins after workshop", when: "15 minutes after each session ends", variables: WORKSHOP },
};

export const WHATSAPP_KINDS = Object.keys(WHATSAPP_EVENTS);

// The "template for" of a template made outside this app (in WhatsApp Manager): it belongs to no event.
export const IMPORTED_KIND = "imported";
// What each detail is called when the school matches a blank of an imported template to it.
export const DETAIL_LABELS = {
  name: "Student's first name",
  email: "Student's email",
  phone: "Student's phone",
  course: "Course name",
  offer: "Offer name",
  creator: "Your name or academy name",
  amount: "Amount",
  link: "Link",
  workshop: "Workshop name",
  date: "Date",
  time: "Time",
  duration: "Duration",
  old_date: "Earlier date",
  old_time: "Earlier time",
};

// The blanks of a template written elsewhere, in the order they appear: {{1}}, {{2}} or {{first_name}}.
export const blanksIn = (body) => [...new Set([...String(body ?? "").matchAll(/\{\{\s*([A-Za-z0-9_]+)\s*\}\}/g)].map((m) => m[1]))];

// Checks which detail fills each blank. Every blank needs one detail that its event has.
// Returns { ok: { blank: detail } } or { error }.
export function cleanVariableMap(kind, body, input) {
  const allowed = WHATSAPP_EVENTS[kind]?.variables ?? [];
  const map = {};
  for (const blank of blanksIn(body)) {
    const detail = String(input?.[blank] ?? "");
    if (!allowed.includes(detail)) return { error: `Choose what fills {{${blank}}}.` };
    map[blank] = detail;
  }
  return { ok: map };
}

export const kindTitle = (kind) => (kind === IMPORTED_KIND ? "Made in WhatsApp Manager" : (WHATSAPP_EVENTS[kind]?.title ?? kind));

export const CATEGORIES = [
  { value: "UTILITY", label: "Utility", hint: "Something the student did or asked for: receipts, reminders, updates." },
  { value: "MARKETING", label: "Marketing", hint: "Anything that promotes. Only sent to people who agreed at checkout." },
];

// The file a template can carry above its text, with WhatsApp's own limits.
//   format: the word Engazo uses for it
export const ATTACHMENTS = {
  IMAGE: { label: "Image", format: "image", accept: "image/jpeg,image/png", formats: "a JPG or PNG image", maxMb: 5 },
  DOCUMENT: { label: "PDF", format: "document", accept: "application/pdf", formats: "a PDF file", maxMb: 16 },
  VIDEO: { label: "Video", format: "video", accept: "video/mp4", formats: "an MP4 video", maxMb: 16 },
};

// What each blank looks like when filled in. WhatsApp's reviewers see these too.
export const SAMPLE_VALUES = {
  name: "Asha",
  email: "asha@example.com",
  phone: "+919876543210",
  course: "Photography Basics",
  offer: "Photography Bundle",
  creator: "Riya Teaches",
  amount: "₹999",
  link: "https://example.com/learn",
  workshop: "Live Q&A",
  date: "Dec 15, 2026",
  time: "7:00 PM IST",
  duration: "1 hour",
  old_date: "Dec 12, 2026",
  old_time: "6:00 PM IST",
};

export const NAME_MAX = 60;
export const BODY_MAX = 1024;
export const BUTTON_MAX = 25;

// "Order Confirmed!" → "order_confirmed": WhatsApp allows only lower-case letters, digits and underscores.
export const templateName = (typed) =>
  String(typed ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, NAME_MAX);

// The blanks a message uses, each once, in the order they appear.
export function variablesIn(body) {
  return [...new Set([...String(body ?? "").matchAll(/\{\{([a-z_]+)\}\}/g)].map((m) => m[1]))];
}

// The message as a person will read it, with a value in place of each blank.
export function fillTemplate(body, values = SAMPLE_VALUES) {
  return String(body ?? "").replace(/\{\{([a-z_]+)\}\}/g, (whole, key) => values[key] ?? whole);
}

// Checks and cleans what the form sends. Returns { value } or { error, fieldErrors }.
export function cleanWhatsappTemplate(input) {
  const kind = String(input?.kind ?? "");
  const event = WHATSAPP_EVENTS[kind];
  const name = String(input?.name ?? "").trim();
  const category = String(input?.category ?? "");
  const body = String(input?.body ?? "").replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  const buttonText = String(input?.buttonText ?? "").replace(/\s+/g, " ").trim();
  const buttonUrl = String(input?.buttonUrl ?? "").trim();
  const headerType = String(input?.headerType ?? "");
  const headerUrl = String(input?.headerUrl ?? "").trim();
  const headerName = String(input?.headerName ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, 200);
  const fieldErrors = {};

  if (!event) fieldErrors.kind = "Choose what this template is for";
  if (!name) fieldErrors.name = "Write a template name";
  else if (!/^[a-z][a-z0-9_]{2,}$/.test(name) || name.length > NAME_MAX) fieldErrors.name = "Use 3 or more lower-case letters, numbers and underscores, starting with a letter";
  if (!CATEGORIES.some((c) => c.value === category)) fieldErrors.category = "Choose a category";

  if (!body) fieldErrors.body = "Write the message";
  else if (body.length > BODY_MAX) fieldErrors.body = `Use at most ${BODY_MAX} characters`;
  else if (event) {
    const unknown = [...body.matchAll(/\{\{(.*?)\}\}/g)].map((m) => m[1]).filter((v) => !event.variables.includes(v));
    if (unknown.length) fieldErrors.body = `{{${unknown[0]}}} can't be used in this message. Use only the variables listed.`;
    else if (/\{\{|\}\}/.test(body.replace(/\{\{[a-z_]+\}\}/g, ""))) fieldErrors.body = "A variable is written like {{name}}";
    // WhatsApp's own rules.
    else if (/^\{\{[a-z_]+\}\}/.test(body) || /\{\{[a-z_]+\}\}$/.test(body)) fieldErrors.body = "WhatsApp does not allow a message to start or end with a variable. Add some words before and after.";
    else if (/\}\}\s*\{\{/.test(body)) fieldErrors.body = "Put some words between two variables";
  }

  if (buttonText || buttonUrl) {
    if (!buttonText) fieldErrors.buttonText = "Write the button name";
    else if (buttonText.length > BUTTON_MAX) fieldErrors.buttonText = `Use at most ${BUTTON_MAX} characters`;
    let ok = false;
    try {
      ok = new URL(buttonUrl).protocol === "https:" && buttonUrl.length <= 2000 && !/[{}\s]/.test(buttonUrl);
    } catch {}
    if (!ok) fieldErrors.buttonUrl = "Enter a full link that starts with https://";
  }

  if (headerType) {
    if (!ATTACHMENTS[headerType]) fieldErrors.headerType = "Choose an attachment type";
    else if (!/^https:\/\/\S+$/.test(headerUrl)) fieldErrors.headerType = `Upload ${ATTACHMENTS[headerType].formats}`;
  }

  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };
  const header = headerType ? { headerType, headerUrl, headerName: headerName || null } : { headerType: null, headerUrl: null, headerName: null };
  return { value: { kind, name, category, body, buttonText: buttonText || null, buttonUrl: buttonUrl || null, ...header } };
}

// How a template's state reads on the page.
export const TEMPLATE_STATUS = {
  PENDING: { text: "Pending", cls: "bg-amber-500 text-white" },
  APPROVED: { text: "Approved", cls: "bg-green-600 text-white" },
  REJECTED: { text: "Rejected", cls: "bg-red-600 text-white" },
  PAUSED: { text: "Paused", cls: "bg-red-600 text-white" },
  DISABLED: { text: "Disabled", cls: "bg-red-600 text-white" },
};

// ---------------------------------------------------------------- the business profile

// What customers see when they open the chat: picture, about line and details. WhatsApp's limits.
export const PROFILE_LIMITS = { about: 139, description: 512, address: 256, email: 128, websites: 2 };
export const VERTICALS = [
  { value: "EDU", label: "Education" },
  { value: "PROF_SERVICES", label: "Professional services" },
  { value: "HEALTH", label: "Health and wellness" },
  { value: "BEAUTY", label: "Beauty and fitness" },
  { value: "ENTERTAIN", label: "Entertainment" },
  { value: "NONPROFIT", label: "Non-profit" },
  { value: "EVENT_PLAN", label: "Event planning" },
  { value: "FINANCE", label: "Finance" },
  { value: "RETAIL", label: "Retail" },
  { value: "OTHER", label: "Other" },
];

// Checks the profile form. Returns { ok: patch } for Engazo (an empty string clears a field, except about),
// or { error, fieldErrors }.
export function cleanProfile(input) {
  const text = (v) => String(v ?? "").trim();
  const value = { about: text(input?.about), description: text(input?.description), address: text(input?.address), email: text(input?.email), vertical: text(input?.vertical) };
  const websites = (Array.isArray(input?.websites) ? input.websites : []).map(text).filter(Boolean);
  const fieldErrors = {};
  if (!value.about) fieldErrors.about = "Write a short line about your business";
  for (const key of ["about", "description", "address", "email"]) {
    if (value[key].length > PROFILE_LIMITS[key]) fieldErrors[key] = `At most ${PROFILE_LIMITS[key]} characters`;
  }
  if (value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) fieldErrors.email = "Enter a valid email address";
  if (websites.length > PROFILE_LIMITS.websites) fieldErrors.websites = `At most ${PROFILE_LIMITS.websites} websites`;
  else if (websites.some((w) => !/^https?:\/\/\S+$/i.test(w))) fieldErrors.websites = "Each website must start with http:// or https://";
  if (value.vertical && !/^[A-Z_]{2,30}$/.test(value.vertical)) fieldErrors.vertical = "Choose a category";
  if (Object.keys(fieldErrors).length) return { error: "Please fix the highlighted fields.", fieldErrors };
  return { ok: { ...value, websites } };
}
