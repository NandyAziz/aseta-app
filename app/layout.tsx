import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { NativeBootstrap } from "@/components/native-bootstrap";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ASETA — Naga Penjelajah Asetmu",
  description:
    "ASETA: aplikasi auto round-up investment berbasis gamified. Setiap kembalian receh QRIS diputar otomatis ke Emas Digital & Reksadana, sementara maskot Aseta berevolusi dari telur hingga naga.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0f5c46",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className={`${geistSans.className} min-h-full flex flex-col bg-canvas text-ink`}>
        <NativeBootstrap />
        {children}
      </body>
    </html>
  );
}
