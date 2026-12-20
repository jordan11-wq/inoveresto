"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Store,
} from "lucide-react";
import type { PaymentMode } from "@/lib/domain/types";

export default function RegisterRestaurantPage() {
  const router = useRouter();
  const [restaurantName, setRestaurantName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("+225 ");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("postpaid");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [website, setWebsite] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantName,
          address: address || "Abidjan, Côte d'Ivoire",
          phone,
          paymentMode,
          firstName,
          lastName,
          email,
          password,
          website,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erreur lors de l'inscription.");
        setLoading(false);
        return;
      }

      // Connexion automatique du propriétaire créé sur Supabase Auth
      try {
        const { createSupabaseBrowserClient } = await import(
          "@/lib/supabase/client"
        );
        const supabase = createSupabaseBrowserClient();
        if (supabase) {
          await supabase.auth.signInWithPassword({
            email: email.trim().toLowerCase(),
            password,
          });
        }
      } catch {
        // Mode démo ou connexion manuelle ensuite
      }

      router.push("/onboarding");
      router.refresh();
    } catch {
      setError("Erreur réseau. Réessayez.");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-40px)] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch animate-fade-up">
        {/* Left Showcase Panel */}
        <div className="hidden lg:flex lg:col-span-5 card-insight p-10 flex-col justify-between">
          <div className="space-y-6">
            <Link href="/" className="inline-flex items-center gap-2.5 group">
              <span className="h-10 w-10 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white font-black text-base flex items-center justify-center shadow-sm transition-transform duration-150 group-hover:scale-105 group-hover:-rotate-3">
                IR
              </span>
              <span className="font-extrabold text-lg tracking-tight">
                Inov <span className="text-flame-400">Resto</span>
              </span>
            </Link>

            <div className="space-y-3 pt-4">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-flame-200">
                <Sparkles className="h-3.5 w-3.5" />
                14 jours d&apos;essai gratuit
              </div>
              <h2 className="text-3xl font-extrabold leading-tight">
                Lancez votre service par QR code en 2 minutes.
              </h2>
              <p className="text-sm text-white/75 leading-relaxed">
                Créez votre établissement, imprimez vos QR codes et pilotez vos ventes, stocks et encaissements depuis votre téléphone.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-8 border-t border-white/10 text-xs text-white/85">
            {[
              "4 tables et QR codes générés automatiquement à l'inscription",
              "0 % de commission sur vos ventes, abonnement mensuel FCFA",
              "Rapport PDF anti-fraude envoyé sur votre WhatsApp chaque soir",
            ].map((item) => (
              <p key={item} className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                {item}
              </p>
            ))}
          </div>
        </div>

        {/* Right Form */}
        <div className="lg:col-span-7 space-y-5">
          <div className="text-center lg:text-left space-y-1.5">
            <div className="lg:hidden inline-flex h-12 w-12 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white items-center justify-center shadow-flame-glow mb-1">
              <Store className="h-6 w-6" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-900">
              Inscrire mon restaurant
            </h1>
            <p className="text-sm text-ink-500">
              Configuration rapide sans carte bancaire requise.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="card-surface p-6 sm:p-7 space-y-4">
            {/* Champ honeypot anti-bot caché aux humains */}
            <div className="sr-only" aria-hidden="true">
              <label htmlFor="company-website">Site web</label>
              <input
                id="company-website"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            {error && (
              <div className="rounded-2xl bg-[#FEECEB] border border-[#FCA5A5] px-4 py-3 text-xs font-bold text-[#DC2626] animate-scale-in">
                {error}
              </div>
            )}

            <div className="space-y-3">
              <p className="text-xs font-extrabold uppercase tracking-wider text-flame-600">
                1. Votre établissement
              </p>
              <input
                type="text"
                required
                value={restaurantName}
                onChange={(e) => setRestaurantName(e.target.value)}
                placeholder="Nom du restaurant / maquis (ex: Maquis Chez Tantie Awa)"
                className="input-field"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Quartier / Ville (ex: Cocody, Abidjan)"
                  className="input-field"
                />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+225 07 00 00 00 00"
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMode("postpaid")}
                  className={
                    paymentMode === "postpaid"
                      ? "rounded-2xl border-2 border-flame-500 bg-flame-50/70 p-3 text-left text-xs font-bold text-flame-800 transition-all shadow-sm"
                      : "rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] p-3 text-left text-xs font-semibold text-ink-700 hover:bg-white hover:border-flame-200 transition-all"
                  }
                >
                  Paiement après repas
                  <span className="block font-normal text-ink-500 mt-0.5">
                    Maquis, restaurant, terrasse
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMode("prepaid")}
                  className={
                    paymentMode === "prepaid"
                      ? "rounded-2xl border-2 border-flame-500 bg-flame-50/70 p-3 text-left text-xs font-bold text-flame-800 transition-all shadow-sm"
                      : "rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] p-3 text-left text-xs font-semibold text-ink-700 hover:bg-white hover:border-flame-200 transition-all"
                  }
                >
                  Paiement avant repas
                  <span className="block font-normal text-ink-500 mt-0.5">
                    Fast-food, comptoir
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-[#F0F2F1]">
              <p className="text-xs font-extrabold uppercase tracking-wider text-flame-600">
                2. Compte propriétaire
              </p>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Prénom"
                  className="input-field"
                />
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Nom"
                  className="input-field"
                />
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email professionnel"
                className="input-field"
              />
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mot de passe (8 caractères min.)"
                className="input-field"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-flame w-full text-sm shadow-flame-glow"
            >
              {loading ? "Création de l'espace..." : "Créer mon restaurant"}
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="text-center text-xs text-ink-500">
              Déjà inscrit ?{" "}
              <Link
                href="/login"
                className="font-bold text-flame-600 hover:underline"
              >
                Se connecter
              </Link>
            </p>
          </form>
        </div>
      </div>
    </main>
  );
}
