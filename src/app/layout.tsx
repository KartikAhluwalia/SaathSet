import "@fontsource-variable/archivo/standard.css";
import "@fontsource/anton/latin-400.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const viewport: Viewport = { themeColor: "#faf6eb" };

export const metadata: Metadata = {
  title: "SaathSet · Training journal",
  description: "Log your sets and change equipment mid-workout.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
