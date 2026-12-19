import type { Metadata, Viewport } from "next";
import "./globals.css";
import { InovRestoProvider } from "@/lib/data/store";
import { DemoRoleBar } from "@/components/ui/DemoRoleBar";
import { AsyncFonts } from "@/components/ui/AsyncFonts";

export const metadata: Metadata = {
  title: "Inov Resto — Commande QR Code & Gestion Restaurant en Côte d'Ivoire",
  description:
    "SaaS temps réel de commande par QR code, cuisine, caisse et gestion anti-fraude pour restaurants, maquis, terrasses et hôtels en Côte d'Ivoire.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: "#154D3E",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
      </head>
      <body className="min-h-screen bg-canvas text-ink-900">
        <AsyncFonts />
        <InovRestoProvider>
          <DemoRoleBar />
          {children}
        </InovRestoProvider>
      </body>
    </html>
  );
}
