"use client";

import Link from "next/link";
import { CheckCircle2, QrCode, Users, UtensilsCrossed } from "lucide-react";

export default function OnboardingPage() {
  const steps = [
    {
      title: "1. Ajoutez vos plats & suppléments FCFA",
      desc: "Configurez vos catégories, photos, ajouts payants et retraits gratuits.",
      href: "/gerant/menu",
      icon: UtensilsCrossed,
      cta: "Configurer le menu",
    },
    {
      title: "2. Téléchargez les QR codes de vos tables",
      desc: "Imprimez et plastifiez les QR codes uniques de chaque table.",
      href: "/gerant/tables",
      icon: QrCode,
      cta: "Générer les QR codes",
    },
    {
      title: "3. Créez les comptes de votre équipe",
      desc: "Un accès dédié pour vos serveurs, votre cuisine et votre caisse.",
      href: "/gerant/equipe",
      icon: Users,
      cta: "Ajouter l'équipe",
    },
  ];

  return (
    <main className="max-w-3xl mx-auto px-4 py-12 space-y-6">
      <div className="card-insight p-8 text-center space-y-3 animate-fade-up">
        <div className="h-14 w-14 rounded-full bg-white/15 mx-auto flex items-center justify-center">
          <CheckCircle2 className="h-8 w-8 text-flame-300" />
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">
          Votre espace Inov Resto est prêt !
        </h1>
        <p className="text-sm text-white/80 max-w-lg mx-auto">
          Suivez ces 3 étapes rapides pour lancer votre premier service par QR code dès ce soir.
        </p>
      </div>

      <div className="space-y-3">
        {steps.map((s, idx) => {
          const Icon = s.icon;
          return (
            <div
              key={s.href}
              className={`card-interactive p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-fade-up stagger-${idx + 1}`}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={
                    idx % 2 === 0
                      ? "h-11 w-11 rounded-2xl bg-flame-50 text-flame-600 flex items-center justify-center shrink-0"
                      : "h-11 w-11 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center shrink-0"
                  }
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-bold text-ink-900">{s.title}</h2>
                  <p className="text-xs text-ink-500 mt-0.5">{s.desc}</p>
                </div>
              </div>
              <Link href={s.href} className="btn-secondary text-xs shrink-0">
                {s.cta}
              </Link>
            </div>
          );
        })}
      </div>

      <div className="text-center pt-2 animate-fade-up stagger-4">
        <Link href="/gerant" className="btn-flame text-sm shadow-flame-glow">
          Accéder au Dashboard Gérant
        </Link>
      </div>
    </main>
  );
}
