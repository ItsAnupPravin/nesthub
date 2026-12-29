import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NestHub — Family Operating System",
  description: "Self-hosted, privacy-first family operating system",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="darkmode">
      <body className="antialiased selection:bg-nest-green selection:text-nest-accent">
        {children}
      </body>
    </html>
  );
}
