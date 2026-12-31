import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import { preconnect } from "react-dom";
import { DataProvider } from "@/lib/data/store";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Buddy",
  description:
    "A scheduling app with an AI planning assistant and accountability partners.",
  applicationName: "Buddy",
  appleWebApp: {
    capable: true,
    title: "Buddy",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#FFFFFF",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Opens the connection to the database while the page's code is still downloading.
  preconnect(process.env.NEXT_PUBLIC_SUPABASE_URL!, { crossOrigin: "anonymous" });
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
      <body className="min-h-full bg-background font-sans text-primary">
        <DataProvider>{children}</DataProvider>
      </body>
    </html>
  );
}
