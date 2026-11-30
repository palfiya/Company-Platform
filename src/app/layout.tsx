import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CampusSignal — Find your next move",
  description: "A calmer, clearer workspace for campus placements and internships.",
  icons: { icon: "/brand-mark.svg" }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
