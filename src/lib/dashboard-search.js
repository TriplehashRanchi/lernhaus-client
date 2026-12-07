import { db } from "@/lib/db";
import { formatInr } from "@/lib/money";
import { hasModule } from "@/lib/team";

const PER_GROUP = 5;
const withQuery = (path, q) => `${path}?${new URLSearchParams({ q })}`;

// The dashboard sidebar search: the school's courses, offers, students, orders and coupons that match.
// member is null for the owner; a team member only gets the groups their modules allow.
export async function searchSchool({ creatorId, member, query }) {
  const q = String(query ?? "").trim().slice(0, 100);
  if (q.length < 2) return [];
  const text = { contains: q, mode: "insensitive" };
  const may = (key) => hasModule(member, key);
  const none = Promise.resolve([]);

  const [courses, offers, students, orders, coupons] = await Promise.all([
    may("courses")
      ? db.course.findMany({ where: { creatorId, title: text }, orderBy: { updatedAt: "desc" }, take: PER_GROUP, select: { id: true, title: true, status: true } })
      : none,
    may("offers")
      ? db.offer.findMany({ where: { creatorId, title: text }, orderBy: { updatedAt: "desc" }, take: PER_GROUP, select: { id: true, title: true, status: true, priceInr: true } })
      : none,
    may("students")
      ? db.user.findMany({
          where: { enrollments: { some: { course: { creatorId } } }, OR: [{ name: text }, { email: text }, { phone: { contains: q } }] },
          orderBy: { createdAt: "desc" },
          take: PER_GROUP,
          select: { id: true, name: true, email: true },
        })
      : none,
    may("orders")
      ? db.order.findMany({
          where: { offer: { creatorId }, OR: [{ buyerName: text }, { buyerEmail: text }, { buyerPhone: { contains: q } }, { razorpayPaymentId: { contains: q } }] },
          orderBy: { createdAt: "desc" },
          take: PER_GROUP,
          select: { id: true, buyerName: true, buyerEmail: true, amountInr: true, offer: { select: { title: true } } },
        })
      : none,
    may("coupons")
      ? db.coupon.findMany({ where: { creatorId, code: text }, orderBy: { createdAt: "desc" }, take: PER_GROUP, select: { id: true, code: true, active: true } })
      : none,
  ]);

  const state = (status) => (status === "PUBLISHED" ? "Published" : "Draft");
  return [
    {
      label: "Courses",
      items: courses.map((c) => ({ id: c.id, title: c.title, note: state(c.status), href: `/dashboard/courses/${c.id}` })),
    },
    {
      label: "Offers",
      items: offers.map((o) => ({ id: o.id, title: o.title, note: `${formatInr(o.priceInr)} · ${state(o.status)}`, href: `/dashboard/offers/${o.id}` })),
    },
    {
      label: "Students",
      items: students.map((s) => ({ id: s.id, title: s.name || s.email, note: s.email, href: withQuery("/dashboard/students", s.email) })),
    },
    {
      label: "Orders",
      items: orders.map((o) => ({ id: o.id, title: o.buyerName, note: `${o.offer.title} · ${formatInr(o.amountInr)}`, href: withQuery("/dashboard/orders", o.buyerEmail) })),
    },
    {
      label: "Coupons",
      items: coupons.map((c) => ({ id: c.id, title: c.code, note: c.active ? "Active" : "Off", href: "/dashboard/coupons" })),
    },
  ].filter((group) => group.items.length > 0);
}
