import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kotoba — Japanese vocabulary",
  description: "A focused Japanese vocabulary flashcard PWA",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#f5f3ee" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en"><body>{children}</body></html>;
}
