import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./globals.css";

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
});

const description = "Every campus event and club meetup at Hillsborough College, in one place.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.hawksconnect.com"),
  title: "HawksConnect",
  description,
  openGraph: {
    title: "HawksConnect",
    description,
    url: "/",
    siteName: "HawksConnect",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "HawksConnect",
    description,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${montserrat.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
