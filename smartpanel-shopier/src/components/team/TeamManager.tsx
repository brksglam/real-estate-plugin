"use client";

import { useState, useTransition } from "react";

type TeamRole = "agent" | "viewer";

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  createdAt: string;
}

interface TeamManagerProps {
  initialTeam: TeamMember[];
}

export function TeamManager({ initialTeam }: TeamManagerProps) {
  const [team, setTeam] = useState(initialTeam);
  const [formState, setFormState] = useState({
    name: "",
    email: "",
    role: "agent" as TeamRole,
  });
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setFeedback(null);

    startTransition(() => {
      void (async () => {
        const response = await fetch("/api/team", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(formState),
        });

        const data = await response.json();
        if (!response.ok) {
          if (response.status === 403) {
            window.location.href = "/trial-expired";
            return;
          }

          setError(data?.message ?? "Ekip üyesi eklenemedi.");
          return;
        }

        setTeam((prev) => [data.data.subUser as TeamMember, ...prev]);
        setFormState({ name: "", email: "", role: "agent" });
        setFeedback("Ekip üyesi başarıyla eklendi.");
      })();
    });
  };

  const handleDelete = (id: string) => {
    setError(null);
    setFeedback(null);

    startTransition(() => {
      void (async () => {
        const response = await fetch("/api/team", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id }),
        });

        const data = await response.json();
        if (!response.ok) {
          if (response.status === 403) {
            window.location.href = "/trial-expired";
            return;
          }

          setError(data?.message ?? "Ekip üyesi silinemedi.");
          return;
        }

        setTeam((prev) => prev.filter((member) => member.id !== id));
        setFeedback("Ekip üyesi silindi.");
      })();
    });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6"
      >
        <div>
          <h2 className="text-lg font-semibold text-white">
            Yeni Ekip Üyesi Ekle
          </h2>
          <p className="text-sm text-slate-400">
            Office planın ile ekip arkadaşlarını paneline davet edebilirsin.
          </p>
        </div>

        <label className="flex flex-col gap-2 text-sm">
          <span className="text-slate-300">Ad Soyad</span>
          <input
            required
            value={formState.name}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, name: event.target.value }))
            }
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-slate-100 outline-none transition focus:border-emerald-400"
            placeholder="Örn. Gökçe Yılmaz"
          />
        </label>

        <label className="flex flex-col gap-2 text-sm">
          <span className="text-slate-300">E-posta</span>
          <input
            required
            type="email"
            value={formState.email}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, email: event.target.value }))
            }
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-slate-100 outline-none transition focus:border-emerald-400"
            placeholder="agent@smartpanel.com"
          />
        </label>

        <label className="flex flex-col gap-2 text-sm">
          <span className="text-slate-300">Rol</span>
          <select
            value={formState.role}
            onChange={(event) =>
              setFormState((prev) => ({
                ...prev,
                role: event.target.value as TeamRole,
              }))
            }
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-3 py-2 text-slate-100 outline-none transition focus:border-emerald-400"
          >
            <option value="agent">Danışman (agent)</option>
            <option value="viewer">İzleyici (viewer)</option>
          </select>
        </label>

        {error && (
          <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-200">
            {error}
          </div>
        )}

        {feedback && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">
            {feedback}
          </div>
        )}

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isPending ? "Kaydediliyor..." : "Ekip Üyesi Ekle"}
        </button>
      </form>

      <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/40 p-6">
        <div>
          <h2 className="text-lg font-semibold text-white">Ekip Listesi</h2>
          <p className="text-sm text-slate-400">
            Ekibindeki kişilerin erişimlerini yönet.
          </p>
        </div>

        <div className="space-y-3">
          {team.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-700 bg-slate-900/60 p-10 text-center text-sm text-slate-400">
              Henüz ekip üyen yok. Yukarıdan yeni bir ekip üyesi ekle.
            </div>
          ) : (
            team.map((member) => (
              <div
                key={member.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-base font-semibold text-white">
                    {member.name}
                  </p>
                  <p className="text-sm text-slate-400">{member.email}</p>
                  <p className="mt-1 text-xs uppercase tracking-wide text-slate-500">
                    Rol: {member.role}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(member.id)}
                  disabled={isPending}
                  className="inline-flex items-center justify-center rounded-lg border border-red-500/60 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-red-200 transition hover:border-red-400 hover:text-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  Sil
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

