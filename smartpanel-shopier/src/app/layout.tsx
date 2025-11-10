import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SmartPanel | Shopier Emlak SaaS",
  description:
    "SmartPanel, emlak ofisleri için abonelik bazlı müşteri yönetimi ve FSBO analiz platformu.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-slate-950 text-slate-100 antialiased`}
      >
        <div className="flex min-h-screen flex-col">
          <main className="flex-1">{children}</main>
          <footer className="border-t border-slate-800 bg-slate-950/80 py-6 text-center text-sm text-slate-400">
            © {new Date().getFullYear()} SmartPanel. Tüm hakları saklıdır.
          </footer>
        </div>
      </body>
    </html>
  );
}
