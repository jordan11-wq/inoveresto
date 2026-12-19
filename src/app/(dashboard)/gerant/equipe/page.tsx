"use client";

import { useState } from "react";
import { Plus, Star, UserCheck, UserX } from "lucide-react";
import { useInovResto } from "@/lib/data/store";
import type { StaffRole } from "@/lib/domain/types";
import { ROLE_META } from "@/lib/domain/constants";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function ManagerTeamPage() {
  const { db, addStaffMember, toggleStaffActive } = useInovResto();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("InovResto2026!");
  const [role, setRole] = useState<StaffRole>("waiter");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !lastName.trim()) return;
    addStaffMember({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email:
        email.trim() ||
        `${firstName.trim().toLowerCase()}@${db.restaurant.slug}.ci`,
      phone: phone.trim() || "+225 07 00 00 00 00",
      password: password.trim() || "InovResto2026!",
      role,
    });
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-ink-900">
          Personnel & Rôles
        </h1>
        <p className="text-xs text-ink-500">
          Chaque membre possède son compte et n&apos;accède qu&apos;aux écrans de son rôle.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        <form onSubmit={handleAdd} className="card-surface p-5 space-y-3">
          <h2 className="font-bold text-ink-900">Ajouter un collaborateur</h2>
          <div className="grid grid-cols-2 gap-2.5">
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
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email de connexion"
            className="input-field"
          />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Téléphone (+225...)"
            className="input-field"
          />
          <input
            type="password"
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Mot de passe initial (8 car. min.)"
            className="input-field"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as StaffRole)}
            className="input-field"
          >
            <option value="waiter">Serveur</option>
            <option value="kitchen">Cuisine</option>
            <option value="cashier">Caisse</option>
            <option value="manager">Gérant</option>
            <option value="owner">Propriétaire</option>
          </select>
          <button type="submit" className="btn-flame w-full text-sm shadow-flame-glow">
            <Plus className="h-4 w-4" />
            Créer le compte
          </button>
        </form>

        <div className="lg:col-span-2 card-surface p-5 space-y-3 animate-fade-up">
          <h2 className="font-extrabold text-ink-900">
            Équipe (<span className="data-num">{db.staff.length}</span> membres)
          </h2>
          <div className="space-y-2.5">
            {db.staff.map((member, idx) => {
              const rMeta = ROLE_META[member.role];
              const memberReviews = (db.reviews || []).filter(
                (r) =>
                  (r.waiterStaffId === member.id ||
                    r.waiterName === member.firstName) &&
                  typeof r.waiterRating === "number"
              );
              const avgWaiterRating =
                memberReviews.length > 0
                  ? (
                      memberReviews.reduce(
                        (s, r) => s + (r.waiterRating || 0),
                        0
                      ) / memberReviews.length
                    ).toFixed(1)
                  : null;
              return (
                <div
                  key={member.id}
                  className="rounded-2xl border border-[#ECEEED] bg-[#FAFBFB] hover:bg-white hover:border-flame-200 hover:shadow-sm p-4 flex flex-wrap items-center justify-between gap-3 transition-all duration-150"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={
                        idx % 2 === 0
                          ? "h-11 w-11 rounded-full bg-gradient-to-br from-flame-600 to-flame-500 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm"
                          : "h-11 w-11 rounded-full bg-brand-700 text-white font-extrabold text-sm flex items-center justify-center shrink-0 shadow-sm"
                      }
                    >
                      {member.firstName[0]}
                      {member.lastName[0]}
                    </div>
                    <div>
                      <p className="font-bold text-sm text-ink-900">
                        {member.firstName} {member.lastName}
                      </p>
                      <p className="text-xs text-ink-500">
                        {member.email} · {member.phone}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    {avgWaiterRating && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-extrabold text-amber-800 data-num"
                        title="Note moyenne clients"
                      >
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {avgWaiterRating} ({memberReviews.length})
                      </span>
                    )}
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-bold ${rMeta.badge}`}
                    >
                      {rMeta.label}
                    </span>
                    <StatusBadge
                      label={member.isActive ? "Actif" : "Suspendu"}
                      bg={member.isActive ? "bg-[#E6F6EC]" : "bg-[#FEECEB]"}
                      text={
                        member.isActive ? "text-[#15803D]" : "text-[#DC2626]"
                      }
                      dot={member.isActive ? "bg-[#16A34A]" : "bg-[#EF4444]"}
                    />
                    {member.role !== "owner" && (
                      <button
                        type="button"
                        onClick={() => toggleStaffActive(member.id)}
                        className="btn-secondary py-1.5 px-3 text-xs min-h-[36px]"
                        title={member.isActive ? "Suspendre" : "Réactiver"}
                      >
                        {member.isActive ? (
                          <UserX className="h-3.5 w-3.5 text-[#DC2626]" />
                        ) : (
                          <UserCheck className="h-3.5 w-3.5 text-[#15803D]" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
