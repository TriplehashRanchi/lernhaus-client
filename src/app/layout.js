import { Geist, Geist_Mono, Poppins } from "next/font/google";
import { ConfirmHost } from "@/components/confirm";
import { Toaster } from "@/components/ui/sonner";
import { site } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Only for the logo.
const logoFont = Poppins({
  variable: "--font-logo",
  subsets: ["latin"],
  weight: ["600"],
});

export const metadata = {
  title: { default: site.name, template: `%s · ${site.name}` },
  description: site.tagline,
  icons: { icon: site.assets.icon },
};

export default function RootLayout({ children }) {
  return (
    <html
      // The deployment's brand colours (customers/<id>/brand.js) override the defaults in globals.css.
      style={Object.fromEntries(Object.entries(site.colors).map(([shade, hex]) => [`--brand-${shade}`, hex]))}
      lang="en"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} ${logoFont.variable} h-full antialiased`}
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
