"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  getSafeRedirectPath,
  isSupabaseConfigured,
} from "@/lib/supabase/config";
import { canRoleAccessPath, ROLE_HOME } from "@/lib/supabase/roles";
import { useInovResto } from "@/lib/data/store";
import { ROLE_META } from "@/lib/domain/constants";
import type { StaffRole } from "@/lib/domain/types";

const QUERY_ERRORS: Record<string, string> = {
  lien_invalide: "Ce lien de vérification est invalide. Demandez-en un nouveau.",
  lien_expire: "Ce lien a expiré. Veuillez recommencer l'opération.",
  compte_desactive: "Votre compte a été désactivé par votre gérant.",
};

const QUERY_MESSAGES: Record<string, string> = {
  mot_de_passe_mis_a_jour:
    "Votre mot de passe a été mis à jour. Connectez-vous avec vos nouveaux identifiants.",
};

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setActiveStaffByRole } = useInovResto();

  const rawNext = searchParams.get("next");
  const queryErrorCode = searchParams.get("error");
  const queryMessageCode = searchParams.get("message");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    queryErrorCode ? QUERY_ERRORS[queryErrorCode] || null : null
  );
  const infoMessage = queryMessageCode
    ? QUERY_MESSAGES[queryMessageCode] || null
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (!isSupabaseConfigured()) {
      router.push("/gerant");
      return;
    }

    const { createSupabaseBrowserClient } = await import(
      "@/lib/supabase/client"
    );
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      router.push("/gerant");
      return;
    }

    const { data, error: signInErr } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (signInErr || !data.user) {
      setError("Email ou mot de passe incorrect.");
      setLoading(false);
      return;
    }

    const { data: staff } = await supabase
      .from("staff_members")
      .select("role, is_active")
      .eq("user_id", data.user.id)
      .limit(1)
      .maybeSingle();

    if (staff && staff.is_active === false) {
      await supabase.auth.signOut();
      setError("Votre compte a été désactivé par votre gérant.");
      setLoading(false);
      return;
    }

    const role = staff?.role as StaffRole | undefined;
    if (!role) {
      router.push("/onboarding");
      router.refresh();
      return;
    }

    const roleHome = ROLE_HOME[role] || ROLE_META[role]?.route || "/gerant";
    const safeNext = getSafeRedirectPath(rawNext, roleHome);
    const destination = canRoleAccessPath(role, safeNext) ? safeNext : roleHome;

    router.push(destination);
    router.refresh();
  };

  const quickDemoLogin = (role: StaffRole) => {
    setActiveStaffByRole(role);
    router.push(ROLE_META[role].route);
  };

  return (
    <main className="min-h-[calc(100vh-40px)] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch animate-fade-up">
        {/* Left Brand Panel (Split SaaS Layout) */}
        <div className="hidden lg:flex lg:col-span-6 card-insight p-10 flex-col justify-between">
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
                Multi-rôles & Temps réel
              </div>
              <h2 className="text-3xl font-extrabold leading-tight">
                Chaque membre de votre équipe accède directement à son espace.
              </h2>
              <p className="text-sm text-white/75 leading-relaxed">
                Serveurs, cuisine, caisse et gérant travaillent ensemble en direct avec une traçabilité complète sur chaque FCFA.
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-8 border-t border-white/10 text-xs text-white/85">
            {[
              "Cloisonnement strict multi-restaurants (RLS Supabase)",
              "Redirection automatique selon votre rôle dès connexion",
              "Rapport anti-fraude PDF envoyé chaque soir sur WhatsApp",
            ].map((item) => (
              <p key={item} className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-4 w-4 text-emerald-300 shrink-0" />
                {item}
              </p>
            ))}
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
          <div className="space-y-1.5 text-center lg:text-left">
            <Link
              href="/"
              className="lg:hidden inline-flex h-12 w-12 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white font-black text-lg items-center justify-center shadow-flame-glow mb-2"
            >
              IR
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-900">
              Connexion à votre espace
            </h1>
            <p className="text-sm text-ink-500">
              Connectez-vous avec vos identifiants personnel ou propriétaire.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="card-surface p-6 sm:p-7 space-y-4"
          >
            {infoMessage && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs font-bold text-emerald-800 animate-scale-in">
                {infoMessage}
              </div>
            )}

            {error && (
              <div className="rounded-2xl bg-[#FEECEB] border border-[#FCA5A5] px-4 py-3 text-xs font-bold text-[#DC2626] animate-scale-in">
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="text-xs font-bold text-ink-700"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ex: kouassi@maquisbaobab.ci"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="login-password"
                  className="text-xs font-bold text-ink-700"
                >
                  Mot de passe
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-flame-600 hover:underline"
                >
                  Mot de passe oublié ?
                </Link>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-flame w-full text-sm shadow-flame-glow"
            >
              {loading ? "Connexion en cours..." : "Se connecter"}
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="text-center text-xs text-ink-500 pt-1">
              Nouveau restaurant ?{" "}
              <Link
                href="/register"
                className="font-bold text-flame-600 hover:underline"
              >
                Créer mon compte établissement
              </Link>
            </p>
          </form>

          {!isSupabaseConfigured() && (
            <div className="card-surface p-5 space-y-3 bg-flame-50/50 border-flame-200/80">
              <div className="flex items-center gap-2 text-xs font-bold text-flame-800">
                <ShieldCheck className="h-4 w-4 text-flame-600" />
                Connexion rapide 1 clic (Mode Démo local)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(["owner", "waiter", "kitchen", "cashier"] as StaffRole[]).map(
                  (r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => quickDemoLogin(r)}
                      className="rounded-2xl bg-white border border-[#E5E7E6] px-3 py-2.5 text-xs font-bold text-ink-900 hover:border-flame-400 hover:text-flame-700 hover:-translate-y-0.5 transition-all shadow-sm active:scale-95"
                    >
                      {ROLE_META[r].label}
                    </button>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-[calc(100vh-40px)] flex items-center justify-center px-4 py-8">
          <div className="w-full max-w-md h-80 rounded-3xl bg-white border border-[#ECEEED] animate-pulse" />
        </main>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
