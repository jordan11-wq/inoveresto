"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Lock, ShieldCheck } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setLoading(true);
    try {
      const { createSupabaseBrowserClient } = await import(
        "@/lib/supabase/client"
      );
      const supabase = createSupabaseBrowserClient();
      if (!supabase) {
        setError("Service d'authentification indisponible.");
        setLoading(false);
        return;
      }

      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError(
          updateErr.message ||
            "Impossible de mettre à jour le mot de passe. Demandez un nouveau lien."
        );
        setLoading(false);
        return;
      }

      setDone(true);
      setTimeout(() => {
        router.push("/login?message=mot_de_passe_mis_a_jour");
        router.refresh();
      }, 1400);
    } catch {
      setError("Erreur réseau. Réessayez.");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-40px)] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-5 animate-fade-up">
        <div className="text-center space-y-2">
          <Link
            href="/"
            className="inline-flex h-12 w-12 rounded-2xl bg-gradient-to-br from-brand-700 to-brand-600 text-white items-center justify-center shadow-sm"
          >
            <ShieldCheck className="h-6 w-6" />
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-900">
            Nouveau mot de passe
          </h1>
          <p className="text-sm text-ink-500">
            Choisissez un mot de passe solide d&apos;au moins 8 caractères pour sécuriser votre espace.
          </p>
        </div>

        <div className="card-surface p-6 sm:p-7 space-y-4">
          {done ? (
            <div className="text-center space-y-3 py-3 animate-scale-in">
              <div className="h-12 w-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="text-base font-extrabold text-ink-900">
                Mot de passe mis à jour !
              </h2>
              <p className="text-xs text-ink-500">
                Redirection vers votre espace en cours…
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-2xl bg-[#FEECEB] border border-[#FCA5A5] px-4 py-3 text-xs font-bold text-[#DC2626] animate-scale-in">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="new-password"
                  className="text-xs font-bold text-ink-700"
                >
                  Nouveau mot de passe
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="new-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="8 caractères minimum"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="confirm-password"
                  className="text-xs font-bold text-ink-700"
                >
                  Confirmer le mot de passe
                </label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="confirm-password"
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Répétez le mot de passe"
                    className="input-field pl-10"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-flame w-full text-sm shadow-flame-glow"
              >
                {loading
                  ? "Enregistrement..."
                  : "Enregistrer le mot de passe"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
