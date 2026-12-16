import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "atelier3d · Chronograph Configurator",
  description:
    "Configure a procedural 3D luxury chronograph: case, bezel, dial, strap and engraving, with shareable links and a bilingual AI copilot.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0b0a09",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // lang/dir are updated client-side from the configuration (see Configurator).
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
