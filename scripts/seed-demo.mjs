// Fills an empty database with demo data so the whole platform can be shown and tried:
// a creator with offers, courses of every lesson type, students, paid and refunded orders,
// earnings, payouts and admin work. Run it with:
//
//   npm run seed:demo -- --creator you@example.com --name "Aarav Mehta" [--student you+student@example.com]
//
// It creates real sign-in accounts for the emails you give (and for every email in ADMIN_EMAILS),
// so you can log in at /login with an emailed code. Everything else is made-up data.
// Run it on a database you are happy to fill; it stops if the creator already has offers.

import { createCipheriv, randomBytes, randomUUID } from "node:crypto";
import { deflateSync } from "node:zlib";
import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";

// ----------------------------------------------------------------------------- arguments
function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}
const creatorEmail = arg("creator")?.trim().toLowerCase();
const creatorName = arg("name")?.trim() || "Aarav Mehta";
const studentEmail = arg("student")?.trim().toLowerCase();
if (!creatorEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(creatorEmail)) {
  console.error('Usage: npm run seed:demo -- --creator you@example.com --name "Aarav Mehta" [--student you+student@example.com]');
  process.exit(1);
}
const adminEmails = String(process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
for (const [label, e] of [["creator", creatorEmail], ["student", studentEmail]]) {
  if (e && adminEmails.includes(e)) {
    console.error(`The ${label} email is in ADMIN_EMAILS. One account has one role: use a different email.`);
    process.exit(1);
  }
}
if (studentEmail && studentEmail === creatorEmail) {
  console.error("The student email must differ from the creator email.");
  process.exit(1);
}

const db = new PrismaClient();
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

const PERCENT = Number(process.env.PLATFORM_COMMISSION_PERCENT ?? 5);
const HOLD_DAYS = Number(process.env.PAYOUT_HOLD_DAYS ?? 7);
const DAY = 86400000;
const now = Date.now();
const ago = (days, hours = 0) => new Date(now - days * DAY - hours * 3600000);
const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 30).replace(/-+$/g, "");
const split = (amount) => {
  const commissionInr = Math.round((amount * PERCENT) / 100);
  return { commissionInr, creatorShareInr: amount - commissionInr };
};

// Same AES-256-GCM format as src/lib/crypto.js
function encrypt(plain) {
  const key = Buffer.from(process.env.ENCRYPTION_KEY ?? "", "hex");
  if (key.length !== 32) throw new Error("ENCRYPTION_KEY must be 64 hex characters");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString("base64")).join(".");
}

// ----------------------------------------------------------------------------- sample files
let crcTable;
function crc32(buf) {
  if (!crcTable) {
    crcTable = Array.from({ length: 256 }, (_, n) => {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      return c >>> 0;
    });
  }
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
// A plain gradient picture, built without any image library.
function gradientPng(w, h, [r1, g1, b1], [r2, g2, b2]) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    for (let x = 0; x < w; x++) {
      const t = (x / w + y / h) / 2;
      raw[row + 1 + x * 3] = Math.round(r1 + (r2 - r1) * t);
      raw[row + 2 + x * 3] = Math.round(g1 + (g2 - g1) * t);
      raw[row + 3 + x * 3] = Math.round(b1 + (b2 - b1) * t);
    }
  }
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
// One second of silence.
function silentWav() {
  const rate = 8000;
  const data = Buffer.alloc(rate, 128);
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate, 28);
  head.writeUInt16LE(1, 32);
  head.writeUInt16LE(8, 34);
  head.write("data", 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}
function samplePdf(title) {
  const text = `BT /F1 24 Tf 72 720 Td (${title}) Tj ET`;
  const objs = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((o, i) => {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("")}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(pdf);
}

// ----------------------------------------------------------------------------- accounts
async function account(email, name, phone) {
  const found = await db.user.findUnique({ where: { email } });
  if (found) return found;
  let id;
  const made = await sb.auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name: name, phone } });
  if (made.error) {
    // The sign-in account may already exist without an app row.
    const list = await sb.auth.admin.listUsers({ page: 1, perPage: 200 });
    id = list.data?.users.find((u) => u.email?.toLowerCase() === email)?.id;
    if (!id) throw new Error(`Could not create the account for ${email}: ${made.error.message}`);
  } else id = made.data.user.id;
  return db.user.create({ data: { id, email, name, phone } });
}
// People who only appear in the sales data (they cannot log in).
const fake = (name, email, phone) => db.user.upsert({ where: { email }, update: {}, create: { id: randomUUID(), email, name, phone } });

async function upload(bucket, path, buffer, contentType) {
  const { error } = await sb.storage.from(bucket).upload(path, buffer, { contentType, upsert: true });
  if (error) throw new Error(`upload ${path}: ${error.message}`);
  return path;
}

// ----------------------------------------------------------------------------- main
async function main() {
  const existing = await db.creator.findFirst({ where: { user: { email: creatorEmail } }, include: { _count: { select: { offers: true } } } });
  if (existing?._count.offers > 0) throw new Error("This creator already has offers. Run the seed on an empty database or a new email.");

  console.log("Creating accounts…");
  for (const e of adminEmails) await account(e, "Platform Admin", null);
  const owner = await account(creatorEmail, creatorName, "+919876500001");
  const slug = slugify(creatorName) || "demo-creator";
  const slugTaken = await db.creator.findUnique({ where: { slug } });
  const creator =
    existing ??
    (await db.creator.create({
      data: {
        userId: owner.id,
        slug: slugTaken ? `${slug}-${randomBytes(2).toString("hex")}` : slug,
        displayName: creatorName,
        bio: "I teach planted aquariums and aquascaping to beginners. Every course is practical, step by step, and made from my own tanks.",
      },
    }));
  await db.user.updateMany({ where: { id: owner.id, role: "STUDENT" }, data: { role: "CREATOR" } });

  console.log("Uploading pictures and files…");
  const folder = owner.id;
  const coverPng = (n, a, b) => upload("public-images", `${folder}/demo-cover-${n}.png`, gradientPng(640, 360, a, b), "image/png");
  const publicUrl = (path) => sb.storage.from("public-images").getPublicUrl(path).data.publicUrl;
  const covers = {
    aqua: publicUrl(await coverPng(1, [16, 120, 130], [10, 70, 110])),
    free: publicUrl(await coverPng(2, [99, 102, 241], [67, 56, 202])),
    bundle: publicUrl(await coverPng(3, [217, 119, 6], [190, 24, 93])),
    draft: publicUrl(await coverPng(4, [71, 85, 105], [30, 41, 59])),
  };
  await db.creator.update({ where: { id: creator.id }, data: { avatarUrl: publicUrl(await upload("public-images", `${folder}/demo-avatar.png`, gradientPng(256, 256, [79, 70, 229], [236, 72, 153]), "image/png")) } });
  const imgFile = await upload("course-files", `${folder}/demo/layout-reference.png`, gradientPng(1200, 800, [14, 116, 144], [22, 163, 74]), "image/png");
  const audFile = await upload("course-files", `${folder}/demo/water-change-walkthrough.wav`, silentWav(), "audio/wav");
  const pdfFile = await upload("course-files", `${folder}/demo/equipment-checklist.pdf`, samplePdf("Equipment checklist"), "application/pdf");

  console.log("Creating courses…");
  const lesson = (title, type, extra = {}) => ({ title, type, ...extra });
  const video = (title, ref, min, extra = {}) => lesson(title, "VIDEO", { videoProvider: "YOUTUBE", videoRef: ref, durationSec: min * 60, ...extra });
  const text = (title, html) => lesson(title, "TEXT", { contentHtml: html });
  const mkCourse = async (c) =>
    db.course.create({
      data: {
        creatorId: creator.id,
        slug: c.slug,
        title: c.title,
        subtitle: c.subtitle,
        description: c.description,
        status: c.status,
        dripType: c.dripType,
        durationMin: c.durationMin,
        modules: {
          create: c.modules.map((m, mi) => ({
            title: m.title,
            position: mi,
            dripAfterDays: m.dripAfterDays ?? null,
            lessons: { create: m.lessons.map((l, li) => ({ position: li, ...l })) },
          })),
        },
      },
      include: { modules: { include: { lessons: true } } },
    });

  const fundamentals = await mkCourse({
    slug: "aquascaping-fundamentals",
    title: "Aquascaping Fundamentals",
    subtitle: "Design and set up your first planted tank",
    description: "<p>Learn the <strong>golden rules of layout</strong>, choose stones and wood, and set up a tank that stays healthy.</p><ul><li>Plan a layout that looks natural</li><li>Pick hardscape and substrate</li><li>Set up lighting, filtration and CO2</li></ul>",
    status: "PUBLISHED",
    dripType: "NO_DRIP",
    durationMin: 95,
    modules: [
      {
        title: "Start here",
        lessons: [
          video("Welcome to the course", "jNQXAC9IVRw", 4, { isFreePreview: true }),
          text("How this course works", "<h2>How to get the most from this course</h2><p>Work through the sections in order. Each chapter is short, so you can finish one in a single sitting.</p><p><strong>Tip:</strong> mark each lesson complete so you can see your progress.</p>"),
          lesson("Equipment checklist (PDF)", "PDF", { filePath: pdfFile, fileName: "equipment-checklist.pdf", fileSize: samplePdf("Equipment checklist").length, fileMime: "application/pdf" }),
        ],
      },
      {
        title: "Planning your layout",
        lessons: [
          video("The golden ratio and focal points", "jNQXAC9IVRw", 15),
          lesson("Layout reference picture", "IMAGE", { filePath: imgFile, fileName: "layout-reference.png", fileSize: 1000, fileMime: "image/png" }),
          text("Choosing stones and wood", "<h2>Hardscape basics</h2><p>Pick <em>three</em> stones of different sizes and keep their texture the same. Soak driftwood until it sinks.</p><ol><li>Dry-lay the stones first</li><li>Fill gaps with smaller pieces</li><li>Check the layout from the front and the sides</li></ol>"),
        ],
      },
      {
        title: "Setting up the tank",
        lessons: [
          video("Substrate, water and planting", "jNQXAC9IVRw", 22),
          lesson("Water change walkthrough (audio)", "AUDIO", { filePath: audFile, fileName: "water-change-walkthrough.wav", fileSize: 8044, fileMime: "audio/wav", durationSec: 600 }),
          lesson("Recommended plant list", "LINK", { linkUrl: "https://example.com/plant-list" }),
        ],
      },
    ],
  });
  const care = await mkCourse({
    slug: "plant-care-essentials",
    title: "Plant Care Essentials",
    subtitle: "Keep your plants healthy and algae-free",
    description: "<p>Fertilising, trimming and fixing common problems. The second section opens a week after you join.</p>",
    status: "PUBLISHED",
    dripType: "ENROLMENT_DATE",
    durationMin: 60,
    modules: [
      { title: "Daily care", dripAfterDays: 0, lessons: [video("Light, CO2 and fertiliser", "jNQXAC9IVRw", 18), text("Weekly care routine", "<p>Trim, <strong>test</strong> and change 30% of the water every week.</p>")] },
      { title: "Fixing problems", dripAfterDays: 7, lessons: [video("Beating algae", "jNQXAC9IVRw", 20), lesson("Troubleshooting guide", "LINK", { linkUrl: "https://example.com/troubleshooting" })] },
    ],
  });
  const hardscape = await mkCourse({
    slug: "advanced-hardscape",
    title: "Advanced Hardscape",
    subtitle: "Dragon stone and driftwood layouts",
    description: "<p>Coming soon.</p>",
    status: "DRAFT",
    dripType: "COMPLETION",
    durationMin: 45,
    modules: [{ title: "Introduction", lessons: [text("What you will build", "<p>A large hardscape-focused layout.</p>")] }],
  });

  console.log("Creating offers…");
  const mkOffer = (o, courses) =>
    db.offer.create({
      data: {
        creatorId: creator.id,
        slug: o.slug,
        title: o.title,
        description: o.description,
        coverUrl: o.coverUrl,
        type: o.type,
        priceInr: o.priceInr,
        compareAtPriceInr: o.compareAtPriceInr ?? null,
        successMessage: o.successMessage ?? null,
        status: o.status,
        createdAt: o.createdAt,
        items: { create: courses.map((c, position) => ({ courseId: c.id, position })) },
      },
    });
  const offerMain = await mkOffer(
    {
      slug: "aquascaping-masterclass",
      title: "Aquascaping Masterclass",
      description: "<p>Everything you need to build and keep a beautiful planted aquarium.</p><ul><li>Step-by-step video lessons</li><li>Checklists and reference pictures</li><li>Lifetime access</li></ul>",
      coverUrl: covers.aqua,
      type: "ONE_TIME",
      priceInr: 149900,
      compareAtPriceInr: 499900,
      successMessage: "Thank you for joining! Start with the welcome lesson and share your first tank in the community.",
      status: "PUBLISHED",
      createdAt: ago(40),
    },
    [fundamentals]
  );
  const offerFree = await mkOffer(
    { slug: "planted-tank-starter", title: "Planted Tank Starter (free)", description: "<p>A short free course so you can try my teaching style.</p>", coverUrl: covers.free, type: "FREE", priceInr: 0, status: "PUBLISHED", createdAt: ago(38) },
    [care]
  );
  const offerBundle = await mkOffer(
    {
      slug: "complete-aquarium-bundle",
      title: "Complete Aquarium Bundle",
      description: "<p>Both paid courses together, at a saving.</p>",
      coverUrl: covers.bundle,
      type: "ONE_TIME",
      priceInr: 299900,
      compareAtPriceInr: 649900,
      status: "PUBLISHED",
      createdAt: ago(30),
    },
    [fundamentals, care]
  );
  await mkOffer({ slug: "advanced-hardscape-workshop", title: "Advanced Hardscape Workshop (draft)", description: "<p>Not ready yet.</p>", coverUrl: covers.draft, type: "ONE_TIME", priceInr: 99900, status: "DRAFT", createdAt: ago(3) }, [hardscape]);

  console.log("Creating students, sales and earnings…");
  const people = [
    ["Diya Sharma", "diya.sharma", "+919810000001"],
    ["Kabir Singh", "kabir.singh", "+919810000002"],
    ["Meera Nair", "meera.nair", "+919810000003"],
    ["Rohan Gupta", "rohan.gupta", "+919810000004"],
    ["Saanvi Reddy", "saanvi.reddy", "+919810000005"],
    ["Vihaan Joshi", "vihaan.joshi", "+919810000006"],
    ["Ananya Iyer", "ananya.iyer", "+919810000007"],
    ["Ishaan Verma", "ishaan.verma", "+919810000008"],
    ["Tara Menon", "tara.menon", "+919810000009"],
    ["Arjun Rao", "arjun.rao", "+919810000010"],
  ];
  const students = [];
  for (const [name, handle, phone] of people) students.push(await fake(name, `${handle}@example.com`, phone));
  const demoStudent = studentEmail ? await account(studentEmail, "Demo Student", "+919876500002") : null;

  let n = 0;
  const courseIds = async (offer) => (await db.offerItem.findMany({ where: { offerId: offer.id } })).map((i) => i.courseId);
  // A paid order: stored like a real one, the creator's share goes to the ledger, the buyer is enrolled.
  async function sale({ user, offer, daysAgo, status = "PAID", amount = offer.priceInr, enroll = true }) {
    n += 1;
    const paidAt = ago(daysAgo, n);
    const s = status === "PAID" || status === "REFUNDED" ? split(amount) : { commissionInr: 0, creatorShareInr: 0 };
    const paid = status === "PAID" || status === "REFUNDED";
    const order = await db.order.create({
      data: {
        offerId: offer.id,
        userId: status === "CREATED" || status === "FAILED" ? null : user.id,
        buyerName: user.name,
        buyerEmail: user.email,
        buyerPhone: user.phone ?? "+919800000000",
        amountInr: amount,
        status,
        ...s,
        razorpayOrderId: amount > 0 ? `order_DEMO${String(n).padStart(4, "0")}` : null,
        razorpayPaymentId: paid && amount > 0 ? `pay_DEMO${String(n).padStart(4, "0")}` : null,
        createdAt: paidAt,
        paidAt: paid ? paidAt : null,
      },
    });
    if (paid && enroll && status === "PAID") {
      for (const courseId of await courseIds(offer)) await db.enrollment.upsert({ where: { userId_courseId: { userId: user.id, courseId } }, update: {}, create: { userId: user.id, courseId, orderId: order.id, createdAt: paidAt } });
    }
    if (paid && s.creatorShareInr > 0) {
      const availableAt = new Date(paidAt.getTime() + HOLD_DAYS * DAY);
      await db.ledgerEntry.create({ data: { creatorId: creator.id, type: "SALE", amountInr: s.creatorShareInr, orderId: order.id, availableAt, note: "Sale", createdAt: paidAt } });
      if (status === "REFUNDED") await db.ledgerEntry.create({ data: { creatorId: creator.id, type: "REFUND", amountInr: -s.creatorShareInr, orderId: order.id, availableAt: availableAt > new Date() ? availableAt : ago(1), note: "Refund", createdAt: ago(Math.max(daysAgo - 2, 0)) } });
    }
    return order;
  }
  // Newest first looks natural on the Orders page; older ones are past the hold and withdrawable.
  await sale({ user: students[0], offer: offerMain, daysAgo: 1 });
  await sale({ user: students[1], offer: offerBundle, daysAgo: 2 });
  await sale({ user: students[2], offer: offerMain, daysAgo: 4 });
  await sale({ user: students[3], offer: offerMain, daysAgo: 6 });
  await sale({ user: students[4], offer: offerMain, daysAgo: 9 });
  await sale({ user: students[5], offer: offerBundle, daysAgo: 12 });
  await sale({ user: students[6], offer: offerMain, daysAgo: 15 });
  await sale({ user: students[7], offer: offerMain, daysAgo: 19 });
  await sale({ user: students[8], offer: offerBundle, daysAgo: 24 });
  await sale({ user: students[9], offer: offerMain, daysAgo: 27 });
  await sale({ user: students[3], offer: offerMain, daysAgo: 11, status: "REFUNDED", enroll: false }); // a refunded order (kept separate from the active enrolment above)
  await sale({ user: students[6], offer: offerMain, daysAgo: 8, status: "FAILED" });
  await sale({ user: students[8], offer: offerMain, daysAgo: 0, status: "CREATED" });
  for (const [i, s] of students.slice(0, 7).entries()) await sale({ user: s, offer: offerFree, daysAgo: 3 + i * 4, amount: 0 });
  if (demoStudent) {
    await sale({ user: demoStudent, offer: offerMain, daysAgo: 5 });
    await sale({ user: demoStudent, offer: offerFree, daysAgo: 5, amount: 0 });
  }

  console.log("Adding learning progress…");
  const lessonIds = (course) => course.modules.flatMap((m) => m.lessons.map((l) => l.id));
  const fundamentalIds = lessonIds(fundamentals);
  const progress = async (user, ids, count, whenDaysAgo) => {
    for (const [i, lessonId] of ids.slice(0, count).entries()) await db.lessonProgress.upsert({ where: { userId_lessonId: { userId: user.id, lessonId } }, update: {}, create: { userId: user.id, lessonId, completedAt: ago(whenDaysAgo, i) } });
  };
  await progress(students[0], fundamentalIds, 2, 0);
  await progress(students[2], fundamentalIds, 5, 2);
  await progress(students[4], fundamentalIds, fundamentalIds.length, 4);
  await progress(students[6], fundamentalIds, 3, 6);
  await progress(students[7], fundamentalIds, 1, 10);
  if (demoStudent) await progress(demoStudent, fundamentalIds, 3, 1);

  console.log("Creating payout details and payouts…");
  const tester = {
    legalName: creatorName,
    panEnc: encrypt("ABCDE1234F"),
    panLast4: "234F",
    accountEnc: encrypt("123456789012"),
    accountLast4: "9012",
    ifsc: "HDFC0001234",
    upiId: null,
    status: "VERIFIED",
    verifiedAt: ago(20),
  };
  await db.payoutAccount.upsert({ where: { creatorId: creator.id }, update: tester, create: { creatorId: creator.id, ...tester } });
  const ready = await db.ledgerEntry.aggregate({ where: { creatorId: creator.id, availableAt: { lte: new Date() } }, _sum: { amountInr: true } });
  const available = ready._sum.amountInr ?? 0;
  const paidAmount = Math.floor((available * 0.45) / 100) * 100;
  const waitingAmount = Math.floor((available * 0.3) / 100) * 100;
  const dest = "Bank account XXXX XXXX 9012 · IFSC HDFC0001234";
  const paid = await db.payout.create({ data: { creatorId: creator.id, amountInr: paidAmount, status: "PAID", destination: dest, reference: "DEMOUTR0001", requestedAt: ago(14), decidedAt: ago(13), paidAt: ago(13) } });
  await db.ledgerEntry.create({ data: { creatorId: creator.id, type: "PAYOUT", amountInr: -paidAmount, payoutId: paid.id, availableAt: ago(14), note: "Payout requested", createdAt: ago(14) } });
  const waiting = await db.payout.create({ data: { creatorId: creator.id, amountInr: waitingAmount, status: "REQUESTED", destination: dest, requestedAt: ago(0, 3) } });
  await db.ledgerEntry.create({ data: { creatorId: creator.id, type: "PAYOUT", amountInr: -waitingAmount, payoutId: waiting.id, availableAt: ago(0, 3), note: "Payout requested", createdAt: ago(0, 3) } });

  // A second creator, so the admin has details to verify.
  const second = await fake("Priya Nair", "priya.nair.demo@example.com", "+919810000020");
  const secondCreator = await db.creator.upsert({
    where: { userId: second.id },
    update: {},
    create: { userId: second.id, slug: `priya-nair-${randomBytes(2).toString("hex")}`, displayName: "Priya Nair", bio: "Marine biology tutor." },
  });
  await db.user.update({ where: { id: second.id }, data: { role: "CREATOR" } });
  await db.payoutAccount.upsert({
    where: { creatorId: secondCreator.id },
    update: {},
    create: { creatorId: secondCreator.id, legalName: "Priya Nair", panEnc: encrypt("PQRSX5678L"), panLast4: "678L", accountEnc: encrypt("998877665544"), accountLast4: "5544", ifsc: "SBIN0004321", upiId: "priya@oksbi", status: "PENDING" },
  });

  const [orders, enrollments, offers] = await Promise.all([db.order.count(), db.enrollment.count(), db.offer.count()]);
  console.log("\nDone. Demo data created:");
  console.log(`  ${offers} offers, 3 courses, ${orders} orders, ${enrollments} enrollments, 2 payouts, 1 creator waiting for verification`);
  console.log(`\nLog in at /login with an emailed code:`);
  console.log(`  Creator : ${creatorEmail}  -> /dashboard`);
  if (demoStudent) console.log(`  Student : ${studentEmail}  -> /learn`);
  for (const e of adminEmails) console.log(`  Admin   : ${e}  -> /admin`);
  console.log(`\nOffer link: /c/${creator.slug}/aquascaping-masterclass`);
}

main()
  .catch((e) => {
    console.error("\nFAILED:", e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
