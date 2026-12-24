import type { Metadata, Viewport } from "next";
import { Anek_Latin } from "next/font/google";
import { AuthProvider } from "@/components/auth";
import { ToastProvider } from "@/components/toast";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const anek = Anek_Latin({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth"],
  variable: "--font-anek",
});

export const metadata: Metadata = {
  title: { default: `${BRAND.name}: QR ordering for restaurants`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
};

export const viewport: Viewport = { themeColor: "#2c1347" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={anek.variable}>
      <body>
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
