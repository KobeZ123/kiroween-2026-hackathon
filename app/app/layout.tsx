import type { Metadata } from "next";
import { IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const ibmPlexMono = IBM_Plex_Mono({
  weight: ["400", "500", "700"],
  subsets: ["latin"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "READER.EXE",
  description: "A terminal RSS reader. A calmer internet, one article at a time.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${ibmPlexMono.variable} h-full`}>
      {/* Page margin: the terminal window floats inside this padding */}
      <body className="h-full overflow-hidden p-3 sm:p-6 lg:p-10">{children}</body>
    </html>
  );
}
