import type { Metadata, Viewport } from "next";
import "./globals.css";
import { InovRestoProvider } from "@/lib/data/store";
import { DemoRoleBar } from "@/components/ui/DemoRoleBar";
import { AsyncFonts } from "@/components/ui/AsyncFonts";

const SITE_URL =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
  "https://inoveresto.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Inov Resto — Commande QR Code & Gestion Restaurant en Côte d'Ivoire",
    template: "%s · Inov Resto",
  },
  description:
    "SaaS temps réel de commande par QR code, écran cuisine, paiement Wave / Orange Money / MTN MoMo / espèces, gestion de stock et rapport WhatsApp anti-fraude pour restaurants, maquis et hôtels en Côte d'Ivoire.",
  keywords: [
    "Inov Resto",
    "commande QR code restaurant",
    "logiciel gestion restaurant Côte d'Ivoire",
    "menu digital Abidjan",
    "logiciel maquis FCFA",
    "paiement Wave Orange Money restaurant",
    "caisse restaurant anti-fraude",
  ],
  authors: [{ name: "Inov Resto" }],
  creator: "Inov Resto",
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "fr_CI",
    url: SITE_URL,
    siteName: "Inov Resto",
    title: "Inov Resto — Vos clients commandent par QR code, vous contrôlez chaque FCFA",
    description:
      "Menu QR mobile sans application, validation serveur anti-faux QR, écran cuisine, paiement Wave / Orange Money / espèces et rapport PDF WhatsApp chaque soir.",
    images: [
      {
        url: "/images/hero-restaurant.jpg",
        width: 1200,
        height: 675,
        alt: "Inov Resto — Commande par QR code et gestion de restaurant en Côte d'Ivoire",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Inov Resto — Commande QR Code & Gestion Restaurant en Côte d'Ivoire",
    description:
      "Pilotez votre restaurant, maquis ou hôtel en temps réel : commandes QR, cuisine, caisse, stocks et rapport WhatsApp chaque soir.",
    images: ["/images/hero-restaurant.jpg"],
  },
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
