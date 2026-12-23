import type { Metadata } from "next";
import "./globals.css";
import "./portal.css";
import "./owner.css";
import { Shell } from "@/components/shell";
export const metadata: Metadata = {
  icons: { icon: "/brand/d4-logo.png", apple: "/brand/d4-logo.png" },
  title: "D4 | Chess Academy & Education Center",
  description:
    "Explore D4 Chess Academy and Education Center. Enquire about admission and access your private student portal.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Shell>{children}</Shell>
      </body>
    </html>
  );
}
