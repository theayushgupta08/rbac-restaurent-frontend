"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { mvpApi } from "@/lib/mvp-api";

export default function SetupPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [restaurantName, setRestaurantName] = useState("");
  const [country, setCountry] = useState<"India" | "America">("India");
  const [currencyCode, setCurrencyCode] = useState("INR");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const changeCountry = (value: "India" | "America") => {
    setCountry(value);
    setCurrencyCode(value === "India" ? "INR" : "USD");
    setTimezone(value === "India" ? "Asia/Kolkata" : "America/New_York");
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      await mvpApi.setupOwner({
        ownerName,
        ownerEmail,
        ownerPassword,
        restaurantName,
        country,
        currencyCode,
        timezone,
      });
      await login(ownerEmail, ownerPassword);
      router.push("/staff");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Restaurant setup failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <form
        onSubmit={submit}
        className="w-full max-w-xl space-y-5 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm"
      >
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
            First-run setup
          </p>
          <h1 className="mt-2 text-3xl font-bold">Create your restaurant</h1>
          <p className="mt-2 text-sm text-slate-600">
            This one-time form creates the first Owner/Admin account.
          </p>
        </div>
        <label className="block text-sm font-medium">
          Restaurant name
          <input required value={restaurantName} onChange={(event) => setRestaurantName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Country
            <select value={country} onChange={(event) => changeCountry(event.target.value as "India" | "America")} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">
              <option value="India">India</option>
              <option value="America">United States</option>
            </select>
          </label>
          <label className="block text-sm font-medium">
            Currency code
            <input required pattern="[A-Z]{3}" value={currencyCode} onChange={(event) => setCurrencyCode(event.target.value.toUpperCase())} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
        </div>
        <label className="block text-sm font-medium">
          Time zone
          <input required value={timezone} onChange={(event) => setTimezone(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Owner name
            <input required minLength={2} value={ownerName} onChange={(event) => setOwnerName(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
          <label className="block text-sm font-medium">
            Owner email
            <input required type="email" value={ownerEmail} onChange={(event) => setOwnerEmail(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
          </label>
        </div>
        <label className="block text-sm font-medium">
          Password (at least 8 characters)
          <input required minLength={8} maxLength={128} type="password" value={ownerPassword} onChange={(event) => setOwnerPassword(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2" />
        </label>
        {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        <button disabled={submitting} className="w-full rounded-xl bg-emerald-700 px-4 py-3 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          {submitting ? "Creating restaurant…" : "Create restaurant and sign in"}
        </button>
      </form>
    </main>
  );
}
