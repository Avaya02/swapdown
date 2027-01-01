import type { Metadata } from "next";
import { Geist_Mono, Instrument_Sans } from "next/font/google";
import "./globals.css";

const instrumentSans = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const title = "Swapdown: find out when a cheaper model can do the job";
const description = "Swapdown tests cheaper models on your app’s own LLM calls, and tells you when one can take over.";

export const metadata: Metadata = {
  metadataBase: new URL("https://swapdown.avayasharma.com"),
  title,
  description,
  openGraph: { title, description, type: "website", siteName: "Swapdown" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${instrumentSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
