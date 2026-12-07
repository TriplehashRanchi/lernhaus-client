import {
  Award,
  Gift,
  IndianRupee,
  LayoutDashboard,
  Link2,
  Mail,
  ShoppingBag,
  Tag,
  Ticket,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  ["Overview", LayoutDashboard],
  ["Offers", Tag],
  ["Orders", ShoppingBag],
  ["Coupons", Ticket],
  ["Earnings", IndianRupee],
  ["Students", Users],
  ["Affiliates", Gift],
  ["Automations", Mail],
  ["Certificates", Award],
];

// The creator dashboard frame: menu on the left, one page on the right. Illustrations only.
function Dashboard({ current, title, action, children }) {
  return (
    <div aria-hidden className="flex h-[440px] overflow-hidden rounded-3xl bg-[#f6f2ee] text-left ring-1 ring-black/10 lg:h-[calc(var(--card-h)-248px)]">
      <div className="hidden w-36 shrink-0 bg-white p-3 sm:block">
        <p className="text-sm font-bold text-slate-900">Dashboard</p>
        <ul className="mt-3 space-y-0.5">
          {NAV.map(([name, Icon]) => (
            <li
              key={name}
              className={cn(
                "flex items-center gap-2 rounded-lg px-2 py-1.5 text-[11px]",
                name === current ? "bg-orange-100 font-semibold text-brand-600" : "text-slate-600"
              )}
            >
              <Icon className="h-3.5 w-3.5" /> {name}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 overflow-hidden p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="truncate text-base font-bold text-slate-900">{title}</p>
          <span className="whitespace-nowrap rounded-full bg-brand-500 px-3 py-1.5 text-[11px] font-semibold text-white">{action}</span>
        </div>
        {children}
      </div>
    </div>
  );
}

function Stat({ label, value, note, tone }) {
  return (
    <div className={cn("min-w-0 rounded-2xl p-3", tone)}>
      <p className="truncate text-[10px] text-slate-600">{label}</p>
      <p className="text-lg font-bold leading-tight text-slate-900">{value}</p>
      <p className="truncate text-[9px] text-slate-500">{note}</p>
    </div>
  );
}

const SALES = [
  ["Neha Gupta", "Spoken English Course", "UPI", "₹1,499"],
  ["Rohan Das", "Interview Practice Pack", "Card", "₹799"],
  ["Meera Iyer", "Spoken English Course", "Net banking", "₹1,499"],
  ["Kabir Khan", "Grammar Basics", "UPI", "₹499"],
  ["Sana Shaikh", "Spoken English Course", "UPI", "₹1,499"],
];

export function PaymentsApp() {
  return (
    <Dashboard current="Earnings" title="Earnings" action="Withdraw">
      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="Total earnings" value="₹84,350" note="From 71 sales" tone="bg-orange-100" />
        <Stat label="This month" value="₹21,480" note="18 sales" tone="bg-sky-100" />
        <Stat label="Ready to withdraw" value="₹12,990" note="To your bank" tone="bg-emerald-100" />
      </div>

      <div className="rounded-2xl bg-white p-3">
        <p className="text-[11px] font-semibold text-slate-900">Last 30 days</p>
        <svg viewBox="0 0 400 80" preserveAspectRatio="none" className="mt-1 h-20 w-full">
          <path d="M0 66 C30 62 45 48 75 52 S125 66 160 46 S215 24 250 36 S305 50 335 26 S380 14 400 8 L400 80 L0 80 Z" fill="var(--brand-500)" opacity="0.12" />
          <path d="M0 66 C30 62 45 48 75 52 S125 66 160 46 S215 24 250 36 S305 50 335 26 S380 14 400 8" fill="none" stroke="var(--brand-500)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
        </svg>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden rounded-2xl bg-white p-3">
        <p className="text-[11px] font-semibold text-slate-900">Recent sales</p>
        <ul className="mt-1 divide-y divide-slate-100">
          {SALES.map(([name, offer, method, amount]) => (
            <li key={name} className="flex items-center gap-2 py-1.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-100 text-[10px] font-bold text-brand-700">
                {name[0]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-medium text-slate-900">{name}</p>
                <p className="truncate text-[9px] text-slate-500">{offer}</p>
              </div>
              <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-[9px] text-slate-600">{method}</span>
              <span className="w-12 text-right text-[11px] font-semibold text-slate-900">{amount}</span>
            </li>
          ))}
        </ul>
      </div>
    </Dashboard>
  );
}

const AFFILIATES = [
  ["Priya Nair", "14 sales", "₹4,200"],
  ["Arjun Mehta", "9 sales", "₹2,700"],
  ["Vikram Rao", "5 sales", "₹1,500"],
];

const EMAILS = [
  ["Purchase confirmation", "Right after payment"],
  ["Purchase drop-off reminder", "A few hours after they leave"],
  ["Come back", "When lessons stop"],
  ["Course completed", "With their certificate"],
];

export function GrowthApp() {
  return (
    <Dashboard current="Affiliates" title="Grow your school" action="Invite affiliate">
      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="Affiliate sales" value="28" note="This month" tone="bg-violet-100" />
        <Stat label="Emails sent" value="342" note="On their own" tone="bg-sky-100" />
        <Stat label="Certificates" value="57" note="Given to finishers" tone="bg-amber-100" />
      </div>

      <div className="flex items-center gap-2 rounded-2xl border-2 border-brand-500 bg-white p-2.5">
        <Link2 className="h-4 w-4 shrink-0 text-brand-500" />
        <p className="min-w-0 flex-1 truncate text-[11px] text-slate-600">yourschool.com/spoken-english?ref=priya</p>
        <span className="rounded-full bg-slate-900 px-3 py-1 text-[10px] font-semibold text-white">Copy</span>
      </div>

      <div className="grid min-h-0 flex-1 gap-2.5 md:grid-cols-2">
        <div className="overflow-hidden rounded-2xl bg-white p-3">
          <p className="text-[11px] font-semibold text-slate-900">Top affiliates</p>
          <ul className="mt-2 space-y-2">
            {AFFILIATES.map(([name, sales, earned]) => (
              <li key={name} className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-100 text-[10px] font-bold text-violet-700">
                  {name[0]}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium text-slate-900">{name}</p>
                  <p className="text-[9px] text-slate-500">{sales}</p>
                </div>
                <span className="text-[11px] font-semibold text-slate-900">{earned}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="overflow-hidden rounded-2xl bg-white p-3">
          <p className="text-[11px] font-semibold text-slate-900">Automatic emails</p>
          <ul className="mt-2 space-y-2">
            {EMAILS.map(([name, when]) => (
              <li key={name} className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-medium text-slate-900">{name}</p>
                  <p className="truncate text-[9px] text-slate-500">{when}</p>
                </div>
                <span className="flex h-4 w-7 shrink-0 justify-end rounded-full bg-emerald-500 p-0.5">
                  <span className="h-3 w-3 rounded-full bg-white" />
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Dashboard>
  );
}
