import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  BarChart3,
  Check,
  ChefHat,
  Clock,
  CreditCard,
  MessageCircle,
  Play,
  Printer,
  QrCode,
  Quote,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  TrendingUp,
  UtensilsCrossed,
} from "lucide-react";
import { HeroInteractivePreview } from "@/components/marketing/HeroInteractivePreview";
import { Reveal } from "@/components/ui/Reveal";

const PROBLEMS = [
  {
    icon: Clock,
    badge: "Douleur n°1 · Rush du soir",
    title: "Carnets papier, attentes & plats mal notés",
    text: "Pendant les heures de pointe ou les matchs, les serveurs sont débordés : commandes oubliées, « j'avais dit sans oignon ! » et clients qui s'impatientent.",
    impact: "-30 % de rotation des tables",
  },
  {
    icon: ShieldAlert,
    badge: "Douleur n°2 · Contrôle caisse",
    title: "Pertes de caisse, coulage & annulations floues",
    text: "Impossible de savoir à distance combien de poulets, poissons ou bouteilles sont réellement sortis de la cuisine face à l'argent déclaré en fin de soirée.",
    impact: "Jusqu'à 50 000 F perdus / sem.",
  },
  {
    icon: AlertTriangle,
    badge: "Douleur n°3 · L'addition",
    title: "Files d'attente au paiement & casse-tête monnaie",
    text: "Allers-retours pour l'addition, billets de 10 000 ou 20 000 F sans monnaie prête, et paiements Wave / Orange Money mal réconciliés par serveur.",
    impact: "Clients frustrés au départ",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: Store,
    title: "Créez votre restaurant en 2 min",
    text: "Renseignez votre carte, vos prix en FCFA, vos suppléments (alloco, attiéké, piment) et les comptes de votre équipe.",
  },
  {
    step: "02",
    icon: Printer,
    title: "Imprimez vos QR codes par table",
    text: "Téléchargez en 1 clic les QR codes uniques de chaque table (Salle, Terrasse, VIP) et plastifiez-les pour vos clients.",
  },
  {
    step: "03",
    icon: TrendingUp,
    title: "Servez, encaissez & contrôlez à 23h",
    text: "Les clients commandent, paient par Wave/OM/MoMo/Espèces, notent vos serveurs ★ et vous recevez le bilan PDF sur WhatsApp.",
  },
];

const TESTIMONIALS = [
  {
    name: "Awa Koné",
    role: "Propriétaire · Maquis Le Baobab",
    city: "Cocody, Abidjan",
    initials: "AK",
    quote:
      "Avant Inov Resto, on avait facilement 40 000 F d'écarts par semaine entre la cuisine et la caisse. Aujourd'hui je reçois mon PDF sur WhatsApp à 23h00, chaque FCFA et chaque serveur est tracé.",
    metric: "+160 000 F récupérés / mois",
  },
  {
    name: "Mamadou Diop",
    role: "Gérant · Terrasse Teranga Grill",
    city: "Plateau, Abidjan",
    initials: "MD",
    quote:
      "Nos clients scannent le QR, ajoutent leurs suppléments et paient par Wave en 5 secondes. Le service est deux fois plus rapide pendant les grands matchs et nos serveurs sont notés 4,9★ !",
    metric: "2× plus rapide au rush",
  },
  {
    name: "Sandrine N'Guessan",
    role: "Directrice · Hôtel-Resto Les Palmiers",
    city: "Grand-Bassam",
    initials: "SN",
    quote:
      "Fini les plats épuisés annoncés trop tard au client : la cuisine coupe un plat en 1 clic et le stock se déduit tout seul. L'application tourne parfaitement même sur nos téléphones Android.",
    metric: "0 erreur de stock en salle",
  },
];

const PLANS = [
  {
    name: "Starter Maquis",
    price: "15 000 F",
    period: "/ mois",
    desc: "Idéal pour les maquis, terrasses et fast-foods jusqu'à 12 tables.",
    features: [
      "Jusqu'à 12 tables avec QR codes imprimables",
      "Menu mobile + personnalisations ajouts/retraits",
      "Interfaces Serveur, Cuisine & Caisse temps réel",
      "Wave, Orange Money, MTN MoMo, Moov & Espèces (calcul monnaie)",
      "Notation clients ★ (serveurs & restaurant) après paiement",
    ],
    featured: false,
  },
  {
    name: "Pro Restaurant",
    price: "35 000 F",
    period: "/ mois",
    desc: "Le pack complet avec stock, recettes et rapport PDF WhatsApp automatique.",
    features: [
      "Tables & membres du personnel illimités",
      "Déduction automatique du stock par recette + rupture auto",
      "Inventaire du soir (stock théorique vs réel)",
      "Rapport anti-fraude PDF envoyé automatiquement sur WhatsApp",
      "Suivi & notes ★ par serveur, top plats, heures de pointe",
      "Choix paiement après ou avant le repas",
    ],
    featured: true,
  },
  {
    name: "Hôtel & Multi-Sites",
    price: "75 000 F",
    period: "/ mois",
    desc: "Pour les hôtels, lounges et groupes de plusieurs établissements.",
    features: [
      "Tout le plan Pro inclus",
      "Zones multiples (Salle, Piscine, Terrasse, Chambres)",
      "Support prioritaire WhatsApp 7j/7 à Abidjan",
      "Formation de votre équipe sur place ou à distance",
      "Accompagnement impression des supports QR de table",
    ],
    featured: false,
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-canvas">
      {/* Navigation pilule flottante légère (0 blur GPU sur mobile) */}
      <header className="sticky top-0 z-30 bg-canvas/[0.97] md:backdrop-blur-md pt-3 pb-2 px-4">
        <div className="max-w-6xl mx-auto bg-surface/[0.98] md:backdrop-blur rounded-full border border-[#E6EBE9] shadow-pill px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <span className="h-9 w-9 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white font-black text-sm flex items-center justify-center shadow-sm transition-transform duration-150 group-hover:scale-105 group-hover:-rotate-3">
              IR
            </span>
            <span className="font-extrabold text-ink-900 tracking-tight text-base">
              Inov <span className="text-flame-600">Resto</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-ink-600">
            <a
              href="#problemes"
              className="hover:text-flame-600 transition-colors"
            >
              Pourquoi Inov Resto
            </a>
            <a
              href="#circuit"
              className="hover:text-flame-600 transition-colors"
            >
              Fonctionnalités
            </a>
            <a
              href="#etapes"
              className="hover:text-flame-600 transition-colors"
            >
              Comment ça marche
            </a>
            <a
              href="#temoignages"
              className="hover:text-flame-600 transition-colors"
            >
              Témoignages
            </a>
            <a href="#tarifs" className="hover:text-flame-600 transition-colors">
              Tarifs FCFA
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-full px-3.5 sm:px-4 py-2 text-xs font-bold text-ink-700 hover:bg-flame-50 hover:text-flame-700 transition"
            >
              Connexion
            </Link>
            <Link
              href="/register"
              className="rounded-full bg-gradient-to-r from-flame-600 to-flame-500 hover:from-flame-700 hover:to-flame-600 text-white px-4 py-2 text-xs font-bold transition-all hover:scale-[1.03] active:scale-[0.98] shadow-sm"
            >
              Essai gratuit
            </Link>
          </div>
        </div>
      </header>

      {/* 1. HERO SECTION — Pleine largeur avec photo d'ambiance restaurant cinématique */}
      <section className="relative overflow-hidden bg-[#071F18] border-b border-white/10">
        {/* Image d'arrière-plan restaurant & grillades optimisée */}
        <img
          src="/images/hero-restaurant.jpg"
          alt="Ambiance restaurant terrasse moderne et grillades en Côte d'Ivoire"
          width={1160}
          height={648}
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-85"
        />
        {/* Voile dégradé émeraude profond -> chaleureux pour une lisibilité irréprochable */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#061A14]/95 via-[#071F18]/80 to-[#071F18]/40"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#061A14]/85 via-transparent to-[#061A14]/35"
        />

        <div className="relative max-w-6xl mx-auto px-4 py-12 sm:py-16 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6 animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-4 py-1.5 text-xs font-bold text-flame-200 shadow-sm">
              <Sparkles className="h-3.5 w-3.5 text-flame-400 shrink-0" />
              Conçu pour les restaurants, maquis, terrasses & hôtels en Côte d&apos;Ivoire
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-black tracking-tight text-white leading-[1.05] drop-shadow-sm">
              Vos clients commandent par QR code.{" "}
              <span className="bg-gradient-to-r from-flame-400 via-amber-300 to-flame-500 bg-clip-text text-transparent">
                Vous contrôlez chaque FCFA.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-white/85 max-w-xl leading-relaxed">
              La plateforme tout-en-un pour maquis, restaurants et hôtels : menu QR sans app, validation serveur, écran cuisine, paiement Wave / Orange Money / Espèces,{" "}
              <strong className="text-white">
                factures caisse, avis clients ★ et rapport PDF WhatsApp à 23h
              </strong>
              .
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                href="/register"
                className="btn-flame text-sm sm:text-base px-7 shadow-flame-glow"
              >
                Commencer gratuitement
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/demo"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white/12 hover:bg-white/20 border border-white/25 text-white font-bold px-6 py-3 min-h-[48px] text-sm sm:text-base transition-all active:scale-95"
              >
                <Play className="h-4 w-4 text-flame-300" />
                Voir la démo live
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-white/80">
              <span className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-300" />
                Ultra-léger sur smartphone & 3G
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-300" />
                0 % commission sur vos ventes
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-300" />
                14 jours gratuits sans carte
              </span>
            </div>
          </div>

          {/* Interactive Micro-UI Showcase flottant au-dessus de l'ambiance */}
          <div className="lg:col-span-5">
            <HeroInteractivePreview />
          </div>
        </div>
      </section>

      <main className="max-w-6xl mx-auto px-4 pt-20 pb-24 space-y-24 sm:space-y-28">

        {/* 2. SECTION PROBLÈME — 3 douleurs concrètes avant Inov Resto */}
        <section id="problemes" className="space-y-10">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#DC2626]">
              Le constat sur le terrain
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-ink-900 leading-tight">
              Ce qui freine aujourd&apos;hui la rentabilité de votre restaurant
            </h2>
            <p className="text-sm sm:text-base text-ink-500">
              Sans outil temps réel adapté au terrain, vous perdez chaque soir du chiffre d&apos;affaires, de la vitesse et de la sérénité.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PROBLEMS.map((p, idx) => {
              const Icon = p.icon;
              return (
                <Reveal key={p.title} delayMs={idx * 80}>
                  <div className="card-surface h-full p-6 sm:p-7 flex flex-col justify-between gap-5 border-[#F5DDD9] bg-gradient-to-b from-white to-[#FFF9F8]">
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="h-11 w-11 rounded-2xl bg-[#FEECEB] text-[#DC2626] flex items-center justify-center shrink-0">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="rounded-full bg-[#FFF1F0] border border-[#FECACA] px-3 py-1 text-[11px] font-bold text-[#B91C1C]">
                          {p.badge}
                        </span>
                      </div>
                      <h3 className="text-lg font-extrabold text-ink-900 leading-snug">
                        {p.title}
                      </h3>
                      <p className="text-sm text-ink-500 leading-relaxed">
                        {p.text}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[#F4E3E1] text-xs font-extrabold text-[#B91C1C] data-num">
                      Impact : {p.impact}
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* 3. SECTION FONCTIONNALITÉS — 4 cartes rôles */}
        <section id="circuit" className="space-y-10">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-widest text-flame-600">
              La solution complète pendant le rush
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-ink-900">
              4 écrans synchronisés, pensés pour la vitesse
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: QrCode,
                step: "01 · Client",
                title: "Scan, Commande & Avis ★",
                text: "Le client scanne le QR, personnalise ses plats, suit la cuisson, paie en 1 tap et note son serveur ainsi que le restaurant.",
              },
              {
                icon: UtensilsCrossed,
                step: "02 · Serveur",
                title: "Validation & Service",
                text: "Alerte son + vibration. 1 tap pour valider (bloque les faux QR) et associer son nom jusqu'au paiement final.",
              },
              {
                icon: ChefHat,
                step: "03 · Cuisine",
                title: "Tickets & Chronos",
                text: "File par ordre d'arrivée, ajouts en vert, retraits en rouge, et bouton « Épuisé » qui retire le plat instantanément.",
              },
              {
                icon: CreditCard,
                step: "04 · Caisse",
                title: "Notif directe & Monnaie",
                text: "Wave, Orange Money, MTN MoMo, Moov ou Espèces s'enregistrent instantanément avec la monnaie à préparer.",
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.step} delayMs={idx * 70}>
                  <div className="card-interactive h-full p-6 space-y-3.5 group">
                    <div
                      className={
                        idx % 2 === 0
                          ? "h-12 w-12 rounded-2xl bg-flame-50 text-flame-600 flex items-center justify-center transition-all duration-150 group-hover:bg-flame-600 group-hover:text-white group-hover:scale-105 group-hover:-rotate-3"
                          : "h-12 w-12 rounded-2xl bg-brand-50 text-brand-700 flex items-center justify-center transition-all duration-150 group-hover:bg-brand-700 group-hover:text-white group-hover:scale-105 group-hover:rotate-3"
                      }
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <p
                      className={
                        idx % 2 === 0
                          ? "text-[11px] font-extrabold text-flame-600 uppercase tracking-wider data-num"
                          : "text-[11px] font-extrabold text-brand-700 uppercase tracking-wider data-num"
                      }
                    >
                      {item.step}
                    </p>
                    <h3 className="text-lg font-extrabold text-ink-900">
                      {item.title}
                    </h3>
                    <p className="text-sm text-ink-500 leading-relaxed">
                      {item.text}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* 4. SECTION COMMENT ÇA MARCHE — 3 étapes simples */}
        <section id="etapes" className="space-y-10">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-widest text-brand-700">
              Mise en place express
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-ink-900">
              Opérationnel dès ce soir en 3 étapes
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
            {HOW_IT_WORKS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.step} delayMs={idx * 80}>
                  <div className="card-surface h-full p-7 space-y-4 relative overflow-hidden">
                    <span className="absolute -right-2 -top-4 text-7xl font-black text-brand-50 data-num select-none pointer-events-none">
                      {item.step}
                    </span>
                    <div className="relative flex items-center gap-3">
                      <span className="h-12 w-12 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white flex items-center justify-center shadow-sm">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="rounded-full bg-flame-50 border border-flame-200 px-3 py-1 text-xs font-extrabold text-flame-700 data-num">
                        Étape {item.step}
                      </span>
                    </div>
                    <h3 className="relative text-xl font-extrabold text-ink-900 leading-snug">
                      {item.title}
                    </h3>
                    <p className="relative text-sm text-ink-500 leading-relaxed">
                      {item.text}
                    </p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* 5. ANTI-FRAUDE, STOCK & RAPPORT WHATSAPP AUTOMATIQUE */}
        <Reveal>
          <section
            id="antifraude"
            className="card-insight p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-2 gap-10 items-center"
          >
            <div className="space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs font-bold text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                Anti-Fraude & Rapport WhatsApp Automatique
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold leading-tight">
                Dormez tranquille, même quand vous n&apos;êtes pas sur place
              </h2>
              <p className="text-sm sm:text-base text-white/80 leading-relaxed">
                À 23h00 ou minuit, votre téléphone sonne sur WhatsApp : vous recevez automatiquement le{" "}
                <strong className="text-white">document PDF complet</strong>{" "}
                avec les ventes, encaissements par canal, comptes par serveur, impayés et écarts de stock — accompagné du lien direct de vérification.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href="/gerant/rapport-soir"
                  className="btn-flame px-6 py-3.5 text-sm shadow-flame-glow"
                >
                  Voir le rapport du soir & PDF
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  icon: MessageCircle,
                  title: "PDF WhatsApp à 23h / 00h",
                  desc: "Notification automatique avec document PDF archivé + lien direct vers le tableau de bord.",
                },
                {
                  icon: ShieldCheck,
                  title: "Zéro suppression cachée",
                  desc: "Impossible d'effacer une commande : toute annulation exige un motif et le nom de l'auteur.",
                },
                {
                  icon: Banknote,
                  title: "Compte & notes ★ par serveur",
                  desc: "Le nom du serveur suit chaque table jusqu'au paiement en caisse et dans les avis clients.",
                },
                {
                  icon: BarChart3,
                  title: "Écarts de stock visibles",
                  desc: "Déduction auto par recette + inventaire du soir comparant stock théorique et réel.",
                },
              ].map((b) => {
                const Icon = b.icon;
                return (
                  <div
                    key={b.title}
                    className="rounded-2xl bg-white/10 border border-white/10 p-5 space-y-2 hover:bg-white/15 transition"
                  >
                    <Icon className="h-5 w-5 text-emerald-300" />
                    <h3 className="font-bold text-sm">{b.title}</h3>
                    <p className="text-xs text-white/75 leading-relaxed">
                      {b.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </Reveal>

        {/* 6. SECTION TÉMOIGNAGES — 3 restaurateurs africains */}
        <section id="temoignages" className="space-y-10">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-widest text-flame-600">
              Ils font confiance à Inov Resto
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-ink-900">
              Approuvé par les restaurateurs en Côte d&apos;Ivoire
            </h2>
            <p className="text-sm text-ink-500">
              Des maquis de quartier aux hôtels de bord de mer, chaque équipe gagne en rapidité et en contrôle.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((t, idx) => (
              <Reveal key={t.name} delayMs={idx * 80}>
                <div className="card-interactive h-full p-6 sm:p-7 flex flex-col justify-between gap-5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className="h-4 w-4 fill-amber-400 text-amber-500"
                          />
                        ))}
                      </div>
                      <Quote className="h-5 w-5 text-flame-200" />
                    </div>

                    <p className="text-sm text-ink-700 leading-relaxed">
                      « {t.quote} »
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-[#F0F2F1]">
                    <span className="inline-flex rounded-full bg-brand-50 text-brand-800 px-3 py-1 text-[11px] font-extrabold data-num">
                      {t.metric}
                    </span>
                    <div className="flex items-center gap-3">
                      <span
                        className={
                          idx % 2 === 0
                            ? "h-10 w-10 rounded-full bg-gradient-to-br from-flame-600 to-flame-500 text-white font-extrabold text-xs flex items-center justify-center shrink-0"
                            : "h-10 w-10 rounded-full bg-brand-700 text-white font-extrabold text-xs flex items-center justify-center shrink-0"
                        }
                      >
                        {t.initials}
                      </span>
                      <div className="min-w-0">
                        <p className="font-extrabold text-sm text-ink-900 truncate">
                          {t.name}
                        </p>
                        <p className="text-xs text-ink-500 truncate">
                          {t.role} · {t.city}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 7. SECTION TARIFICATION — 3 offres FCFA avec Pro mis en avant */}
        <section id="tarifs" className="space-y-10">
          <Reveal className="text-center max-w-2xl mx-auto space-y-2.5">
            <p className="text-xs font-extrabold uppercase tracking-widest text-flame-600">
              Abonnement mensuel transparent
            </p>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-ink-900">
              Des tarifs pensés pour la Côte d&apos;Ivoire
            </h2>
            <p className="text-sm text-ink-500">
              0 % de commission sur vos commandes. 14 jours d&apos;essai gratuit sans engagement.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {PLANS.map((plan, idx) => (
              <Reveal key={plan.name} delayMs={idx * 80}>
                <div
                  className={
                    plan.featured
                      ? "card-insight h-full p-7 flex flex-col justify-between gap-6 ring-4 ring-flame-300/60 transition-transform duration-200 hover:-translate-y-1"
                      : "card-interactive h-full p-7 flex flex-col justify-between gap-6"
                  }
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-extrabold">{plan.name}</h3>
                      {plan.featured && (
                        <span className="rounded-full bg-flame-500/25 border border-flame-300/40 text-flame-200 px-3 py-1 text-[11px] font-extrabold">
                          ★ Le plus choisi
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-3xl font-black data-num">
                        {plan.price}
                      </span>
                      <span
                        className={
                          plan.featured
                            ? "text-xs text-white/70"
                            : "text-xs text-ink-500"
                        }
                      >
                        {plan.period}
                      </span>
                    </div>
                    <p
                      className={
                        plan.featured
                          ? "text-xs text-white/80 leading-relaxed"
                          : "text-xs text-ink-500 leading-relaxed"
                      }
                    >
                      {plan.desc}
                    </p>

                    <ul className="space-y-2.5 pt-2">
                      {plan.features.map((f) => (
                        <li
                          key={f}
                          className="flex items-start gap-2.5 text-xs font-medium"
                        >
                          <Check
                            className={
                              plan.featured
                                ? "h-4 w-4 text-emerald-300 shrink-0 mt-0.5"
                                : "h-4 w-4 text-brand-700 shrink-0 mt-0.5"
                            }
                          />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/register"
                    className={
                      plan.featured
                        ? "btn-flame text-sm w-full shadow-flame-glow"
                        : "btn-primary text-sm w-full"
                    }
                  >
                    Choisir {plan.name}
                  </Link>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 8. SECTION CTA FINAL */}
        <Reveal>
          <section className="card-insight p-8 sm:p-14 text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-4 py-1.5 text-xs font-bold text-flame-200">
              <Sparkles className="h-3.5 w-3.5" />
              Prêt en 2 minutes · Sans carte bancaire
            </div>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight max-w-3xl mx-auto leading-[1.08]">
              Rejoignez les restaurateurs qui pilotent leur service comme des pros
            </h2>
            <p className="text-sm sm:text-base text-white/80 max-w-xl mx-auto leading-relaxed">
              Testez Inov Resto gratuitement pendant 14 jours : vos QR codes sont générés immédiatement et votre premier rapport PDF WhatsApp part dès ce soir.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <Link
                href="/register"
                className="btn-flame text-sm sm:text-base px-8 py-3.5 shadow-flame-glow"
              >
                Commencer gratuitement
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/demo"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold px-6 py-3 min-h-[48px] text-sm sm:text-base transition-all active:scale-95"
              >
                <Play className="h-4 w-4 text-flame-300" />
                Explorer la démo interactive
              </Link>
            </div>
          </section>
        </Reveal>
      </main>

      {/* 9. FOOTER STRUCTURÉ — Fait avec fierté en Afrique */}
      <footer className="bg-brand-950 text-white/80 pt-14 pb-10 px-4 border-t border-white/10">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-5 space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="h-9 w-9 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white font-black text-sm flex items-center justify-center shadow-sm">
                  IR
                </span>
                <span className="font-extrabold text-white tracking-tight text-lg">
                  Inov <span className="text-flame-400">Resto</span>
                </span>
              </div>
              <p className="text-xs text-white/65 leading-relaxed max-w-sm">
                Le SaaS de commande par QR code, gestion cuisine/caisse, stock automatique et contrôle anti-fraude pensé pour les restaurants, maquis et hôtels d&apos;Afrique de l&apos;Ouest.
              </p>
            </div>

            <div className="md:col-span-3 space-y-2.5 text-xs">
              <p className="font-extrabold uppercase tracking-wider text-white/90">
                Produit
              </p>
              <ul className="space-y-2 text-white/70">
                <li>
                  <a href="#problemes" className="hover:text-white transition">
                    Pourquoi Inov Resto
                  </a>
                </li>
                <li>
                  <a href="#circuit" className="hover:text-white transition">
                    Fonctionnalités 4 rôles
                  </a>
                </li>
                <li>
                  <a href="#etapes" className="hover:text-white transition">
                    Comment ça marche
                  </a>
                </li>
                <li>
                  <a href="#tarifs" className="hover:text-white transition">
                    Tarifs FCFA
                  </a>
                </li>
              </ul>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-xs">
              <p className="font-extrabold uppercase tracking-wider text-white/90">
                Accès rapide
              </p>
              <ul className="space-y-2 text-white/70">
                <li>
                  <Link href="/demo" className="hover:text-white transition">
                    Hub Démo interactif (5 rôles)
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-white transition">
                    Connexion équipe & gérant
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="hover:text-white transition">
                    Inscrire mon établissement (14j offerts)
                  </Link>
                </li>
                <li>
                  <Link
                    href="/gerant/rapport-soir"
                    className="hover:text-white transition"
                  >
                    Aperçu Rapport PDF WhatsApp
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/60">
            <p>
              © {new Date().getFullYear()} Inov Resto. Tous droits réservés.
            </p>
            <p className="font-semibold text-white/85 flex items-center gap-1.5">
              <span>Fait avec fierté en Afrique</span>
              <span className="text-flame-400">●</span>
              <span>Abidjan, Côte d&apos;Ivoire</span>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
