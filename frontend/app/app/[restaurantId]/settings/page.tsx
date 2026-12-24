"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSWRConfig } from "swr";
import { useAuth } from "@/components/auth";
import { CurrencyField, timezones } from "@/components/locale-fields";
import { useToast } from "@/components/toast";
import { Button, Dialog, Field, Input, PageHeader, Select, Switch } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { api } from "@/lib/api";
import type { Restaurant } from "@/lib/types";

export default function SettingsPage() {
  const { root, restaurant } = useWorkspace();
  const { reload } = useAuth();
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const toast = useToast();

  const update = (changes: Partial<Restaurant>, done = "Saved") =>
    toast.run(async () => {
      await mutate(root, await api.patch<Restaurant>(root, changes), { revalidate: false });
      if (changes.name) await reload();
    }, done);

  return (
    <>
      <PageHeader title="Settings">
        <Button variant="secondary" onClick={() => setAdding(true)}>Open another restaurant</Button>
      </PageHeader>
      <div className="max-w-3xl space-y-10">
        <Section title="Restaurant" text="Printed on bills and shown to guests.">
          <form
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const text = (name: string) => String(form.get(name) ?? "").trim();
              setBusy(true);
              await update({
                name: text("name"),
                address: text("address") || null,
                phone: text("phone") || null,
                taxId: text("taxId") || null,
                currencyCode: text("currencyCode"),
                timezone: text("timezone"),
                ...(form.has("upiId") && { upiId: text("upiId") || null }),
              });
              setBusy(false);
            }}
          >
            <Field label="Name" className="sm:col-span-2"><Input name="name" required minLength={2} maxLength={120} defaultValue={restaurant.name} /></Field>
            <Field label="Address" className="sm:col-span-2"><Input name="address" maxLength={300} defaultValue={restaurant.address ?? ""} /></Field>
            <Field label="Phone"><Input name="phone" type="tel" maxLength={30} defaultValue={restaurant.phone ?? ""} /></Field>
            <Field label={restaurant.currencyCode === "INR" ? "GSTIN" : "Tax ID"}><Input name="taxId" maxLength={30} defaultValue={restaurant.taxId ?? ""} /></Field>
            <CurrencyField defaultValue={restaurant.currencyCode} />
            <Field label="Time zone">
              <Select name="timezone" defaultValue={restaurant.timezone}>
                {timezones(restaurant.timezone).map((zone) => <option key={zone}>{zone}</option>)}
              </Select>
            </Field>
            {restaurant.currencyCode === "INR" && (
              <Field label="UPI ID" className="sm:col-span-2" hint="Guests get a button that opens their UPI app with the exact amount. Your cashier still confirms the payment arrived.">
                <Input name="upiId" maxLength={100} placeholder="name@bank" defaultValue={restaurant.upiId ?? ""} />
              </Field>
            )}
            <div><Button type="submit" busy={busy}>Save details</Button></div>
          </form>
        </Section>

        <Section title="Orders and prices">
          <div className="divide-y divide-line rounded-xl border border-line bg-paper px-4">
            <SettingRow label="Accept guest orders automatically" hint="Off: the kitchen accepts each order first, which stops mistakes and pranks.">
              <Switch label="Accept guest orders automatically" checked={restaurant.autoAcceptOrders} onChange={(autoAcceptOrders) => void update({ autoAcceptOrders })} />
            </SettingRow>
            <SettingRow label="Menu prices include tax" hint="Off: tax is added to the bill on top of menu prices. Open bills change too.">
              <Switch label="Menu prices include tax" checked={restaurant.taxPricingMode === "INCLUSIVE"} onChange={(on) => void update({ taxPricingMode: on ? "INCLUSIVE" : "EXCLUSIVE" })} />
            </SettingRow>
          </div>
        </Section>
      </div>
      {adding && <NewRestaurantDialog onClose={() => setAdding(false)} />}
    </>
  );
}

function NewRestaurantDialog({ onClose }: { onClose: () => void }) {
  const { restaurant } = useWorkspace();
  const { reload } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Dialog title="Open another restaurant" onClose={onClose} footer={<Button type="submit" form="new-restaurant" busy={busy}>Create restaurant</Button>}>
      <p className="mb-4 text-muted">It gets its own menu, tables, team and reports.</p>
      <form
        id="new-restaurant"
        className="space-y-4"
        onSubmit={async (event) => {
          event.preventDefault();
          const body = Object.fromEntries(new FormData(event.currentTarget));
          setBusy(true);
          await toast.run(async () => {
            const { restaurantId } = await api.post<{ restaurantId: string }>("/staff/restaurants", body);
            await reload();
            router.push(`/app/${restaurantId}`);
          });
          setBusy(false);
        }}
      >
        <Field label="Restaurant name"><Input name="restaurantName" required minLength={2} maxLength={120} autoFocus /></Field>
        <CurrencyField defaultValue={restaurant.currencyCode} />
        <Field label="Time zone">
          <Select name="timezone" defaultValue={restaurant.timezone}>
            {timezones(restaurant.timezone).map((zone) => <option key={zone}>{zone}</option>)}
          </Select>
        </Field>
      </form>
    </Dialog>
  );
}

function Section({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-bold">{title}</h2>
      {text && <p className="text-muted">{text}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function SettingRow({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 py-4">
      <p><span className="text-lg font-semibold">{label}</span><span className="block text-muted">{hint}</span></p>
      {children}
    </div>
  );
}
