import "@fontsource-variable/archivo/standard.css";
import "@fontsource/anton/latin-400.css";
import "./globals.css";
import "./feedback.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { themeInit } from "./theme";

export const viewport: Viewport = {
  themeColor: "#f9f5ed",
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const metadata: Metadata = {
  title: "SaathSet · Training journal",
  description: "Log your sets and change equipment mid-workout.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script>{themeInit}</script>
      </head>
      <body>{children}</body>
    </html>
  );
}
