import { Geist, Geist_Mono } from "next/font/google";
import { ConfirmHost } from "@/components/confirm";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: { default: "Creator Platform", template: "%s · Creator Platform" },
  description: "Sell your courses online and get paid directly.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      {/* suppressHydrationWarning: browser extensions (e.g. ColorZilla) add attributes to <body> */}
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        {children}
        <Toaster position="top-center" offset={{ top: 8 }} mobileOffset={{ top: 8 }} closeButton />
        <ConfirmHost />
      </body>
    </html>
  );
}
