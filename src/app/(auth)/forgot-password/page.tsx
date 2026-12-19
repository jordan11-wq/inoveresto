"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Mail,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (!isSupabaseConfigured()) {
      setError("La réinitialisation par email nécessite une connexion Supabase active.");
      setLoading(false);
      return;
    }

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

      const redirectTo = `${window.location.origin}/auth/callback?next=/reset-password`;
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo }
      );

      if (resetErr) {
        setError(
          "Impossible d'envoyer le lien pour le moment. Vérifiez l'adresse email et réessayez."
        );
        setLoading(false);
        return;
      }

      setSent(true);
      setLoading(false);
    } catch {
      setError("Erreur réseau. Réessayez dans un instant.");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[calc(100vh-40px)] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md space-y-5 animate-fade-up">
        <div className="text-center space-y-2">
          <Link
            href="/"
            className="inline-flex h-12 w-12 rounded-2xl bg-gradient-to-br from-flame-600 to-flame-500 text-white items-center justify-center shadow-flame-glow"
          >
            <KeyRound className="h-5 w-5" />
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-ink-900">
            Mot de passe oublié
          </h1>
          <p className="text-sm text-ink-500">
            Entrez votre email professionnel pour recevoir un lien sécurisé de réinitialisation.
          </p>
        </div>

        <div className="card-surface p-6 sm:p-7 space-y-4">
          {sent ? (
            <div className="space-y-4 text-center py-2 animate-scale-in">
              <div className="h-12 w-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-base font-extrabold text-ink-900">
                  Lien envoyé !
                </h2>
                <p className="text-xs text-ink-500 leading-relaxed">
                  Si un compte existe pour <span className="font-bold text-ink-800">{email}</span>, vous allez recevoir un email contenant un lien pour choisir un nouveau mot de passe.
                </p>
              </div>
              <Link href="/login" className="btn-flame w-full text-sm">
                Retour à la connexion
              </Link>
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
                  htmlFor="forgot-email"
                  className="text-xs font-bold text-ink-700"
                >
                  Email du compte
                </label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-ink-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="ex: gerant@maquisbaobab.ci"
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
                  ? "Envoi du lien..."
                  : "Envoyer le lien de réinitialisation"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          <div className="pt-2 border-t border-[#F0F2F1] text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-600 hover:text-flame-600 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Retour à la connexion
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
