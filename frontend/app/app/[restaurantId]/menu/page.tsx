"use client";

import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import useSWR from "swr";
import { DietMark } from "@/components/diet-mark";
import { useToast } from "@/components/toast";
import { ActionButton, Badge, Button, Dialog, Empty, Field, Input, LoadError, Loading, PageHeader, Select, Switch, Textarea } from "@/components/ui";
import { useWorkspace } from "@/components/workspace";
import { api, errorMessage, imageUrl } from "@/lib/api";
import { DIET_LABEL, money, percent, toMinor } from "@/lib/format";
import { toDishPhoto } from "@/lib/image";
import type { Category, Diet, Menu, MenuItem } from "@/lib/types";

export default function MenuPage() {
  const { root, role, restaurant, pollMs } = useWorkspace();
  const { data, error, mutate } = useSWR(`${root}/menu`, api.get<Menu>, { refreshInterval: pollMs });
  const [editing, setEditing] = useState<MenuItem | { categoryId: string | null } | null>(null);
  const [managing, setManaging] = useState(false);
  const toast = useToast();
  const isOwner = role === "OWNER_ADMIN";

  if (error && !data) return <LoadError error={error} retry={() => void mutate()} />;
  if (!data) return <Loading label="Loading the menu" />;

  const setAvailable = (item: MenuItem, isAvailable: boolean) =>
    toast.run(async () => {
      await api.put(`${root}/menu-items/${item.id}/availability`, { isAvailable });
      await mutate();
    }, isAvailable ? `${item.name} is back on the menu` : `${item.name} is sold out`);

  const visible = isOwner ? data.items : data.items.filter((item) => item.isActive);
  const sections = [
    ...data.categories.map((category) => ({ category, items: visible.filter((item) => item.categoryId === category.id) })),
    { category: null, items: visible.filter((item) => !item.categoryId) },
  ].filter((section) => section.items.length || (section.category && isOwner));

  return (
    <>
      <PageHeader title="Menu">
        {isOwner && (
          <>
            <Button variant="secondary" onClick={() => setManaging(true)}>Categories</Button>
            <Button onClick={() => setEditing({ categoryId: data.categories[0]?.id ?? null })}>
              <Plus className="size-5" /> Add dish
            </Button>
          </>
        )}
      </PageHeader>
      {!isOwner && <p className="-mt-3 mb-6 text-lg text-muted">Switch a dish off when it runs out. Guests see it as sold out at once.</p>}

      {!sections.length && (
        <Empty title="Your menu is empty" action={isOwner && <Button onClick={() => setManaging(true)}>Add a category</Button>}>
          Start with a category such as Mains, set its tax rate, then add dishes to it.
        </Empty>
      )}
      <div className="space-y-9">
        {sections.map(({ category, items }) => (
          <section key={category?.id ?? "none"}>
            <h2 className="flex flex-wrap items-center gap-2 text-xl font-bold">
              {category?.name ?? "No category"}
              {category && <span className="text-base font-normal text-muted">{percent(category.taxRateBps)} tax</span>}
              {category && !category.isActive && <Badge>Hidden</Badge>}
            </h2>
            {items.length ? (
              <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-paper">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                    {item.imageId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={imageUrl(item.imageId)} alt="" className="h-12 w-16 rounded-md object-cover" />
                    ) : (
                      isOwner && (
                        <button type="button" onClick={() => setEditing(item)} aria-label={`Add a photo of ${item.name}`} className="grid h-12 w-16 shrink-0 place-items-center rounded-md bg-ground text-muted hover:text-brand">
                          <ImagePlus className="size-5" />
                        </button>
                      )
                    )}
                    <div className={`min-w-0 flex-1 ${item.isActive ? "" : "opacity-55"}`}>
                      <p className="flex items-center gap-2 text-lg leading-tight font-semibold">
                        <DietMark diet={item.diet} />
                        <span className="min-w-0 break-words">{item.name}</span>
                        {item.isFeatured && <Star className="size-4 shrink-0 fill-turmeric text-turmeric" aria-label="House favourite" />}
                      </p>
                      <p className="text-muted">
                        {money(item.priceMinor, restaurant.currencyCode)}
                        {!item.isActive && " · Hidden"}
                      </p>
                    </div>
                    <span className="hidden text-muted sm:block">{item.isAvailable ? "Available" : "Sold out"}</span>
                    <Switch checked={item.isAvailable} onChange={(next) => void setAvailable(item, next)} label={`${item.name} available`} />
                    {isOwner && (
                      <Button variant="ghost" size="sm" onClick={() => setEditing(item)} aria-label={`Edit ${item.name}`}>
                        <Pencil className="size-5" />
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-muted">
                No dishes yet.{" "}
                <button type="button" className="font-semibold text-brand underline" onClick={() => setEditing({ categoryId: category!.id })}>
                  Add one
                </button>
              </p>
            )}
          </section>
        ))}
      </div>
      {editing && <DishDialog item={editing} categories={data.categories} onSaved={() => mutate()} onClose={() => setEditing(null)} />}
      {managing && <CategoriesDialog categories={data.categories} onChanged={() => mutate()} onClose={() => setManaging(false)} />}
    </>
  );
}

function DishDialog({
  item,
  categories,
  onSaved,
  onClose,
}: {
  item: MenuItem | { categoryId: string | null };
  categories: Category[];
  onSaved: () => Promise<unknown>;
  onClose: () => void;
}) {
  const { root, restaurant } = useWorkspace();
  const existing = "id" in item ? item : null;
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [featured, setFeatured] = useState(existing?.isFeatured ?? false);
  const [active, setActive] = useState(existing?.isActive ?? true);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const preview = photo ? `data:image/jpeg;base64,${photo}` : photo === undefined && existing?.imageId ? imageUrl(existing.imageId) : null;

  const save = async (form: FormData) => {
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const dish = {
      name: text("name"),
      description: text("description") || null,
      priceMinor: toMinor(text("price")),
      categoryId: text("categoryId") || null,
      diet: (text("diet") || null) as Diet | null,
      taxRateBps: text("tax") ? toMinor(text("tax")) : null,
      isFeatured: featured,
      ...(existing && { isActive: active }),
    };
    setBusy(true);
    const saved = await toast.run(async () => {
      const { id } = existing
        ? await api.patch<{ id: string }>(`${root}/menu-items/${existing.id}`, dish)
        : await api.post<{ id: string }>(`${root}/menu-items`, dish);
      if (photo) await api.put(`${root}/menu-items/${id}/image`, { dataBase64: photo });
      else if (photo === null && existing?.imageId) await api.delete(`${root}/menu-items/${id}/image`);
      await onSaved();
    }, `${dish.name} saved`);
    setBusy(false);
    if (saved) onClose();
  };

  return (
    <Dialog
      title={existing ? "Edit dish" : "Add a dish"}
      onClose={onClose}
      footer={<Button type="submit" form="dish" busy={busy}>Save dish</Button>}
    >
      <form
        id="dish"
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save(new FormData(event.currentTarget));
        }}
      >
        <Field label="Name">
          <Input name="name" required maxLength={120} defaultValue={existing?.name} autoFocus={!existing} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={`Price (${restaurant.currencyCode})`}>
            <Input name="price" type="number" inputMode="decimal" required min="0" max="1000000" step="0.01" defaultValue={existing ? existing.priceMinor / 100 : undefined} />
          </Field>
          <Field label="Type">
            <Select name="diet" defaultValue={existing?.diet ?? ""}>
              <option value="">Not shown</option>
              {Object.entries(DIET_LABEL).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Description">
          <Textarea name="description" rows={2} maxLength={400} defaultValue={existing?.description ?? ""} placeholder="What is in it, how it is cooked" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Category">
            <Select name="categoryId" defaultValue={item.categoryId ?? ""}>
              <option value="">None</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Tax %">
            <Input name="tax" type="number" inputMode="decimal" min="0" max="100" step="0.01" placeholder="From category" defaultValue={existing?.taxRateBps != null ? existing.taxRateBps / 100 : undefined} />
          </Field>
        </div>
        <div>
          <p className="mb-1 font-semibold">Photo</p>
          <div className="flex items-center gap-3">
            {preview && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="The dish photo" className="h-20 w-27 rounded-lg object-cover" />
            )}
            <Button variant="secondary" onClick={() => fileInput.current?.click()}>
              <ImagePlus className="size-5" /> {preview ? "Replace" : "Choose photo"}
            </Button>
            {preview && <Button variant="danger" onClick={() => setPhoto(null)}>Remove</Button>}
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                try {
                  setPhoto(await toDishPhoto(file));
                } catch (error) {
                  toast.show(errorMessage(error), "bad");
                }
              }}
            />
          </div>
        </div>
        <SwitchRow label="House favourite" hint="Shown first on the guest menu" checked={featured} onChange={setFeatured} />
        {existing && <SwitchRow label="On the menu" hint="Turn off to hide a seasonal dish" checked={active} onChange={setActive} />}
      </form>
    </Dialog>
  );
}

function SwitchRow({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <p>
        <span className="font-semibold">{label}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </p>
      <Switch label={label} checked={checked} onChange={onChange} />
    </div>
  );
}

function CategoriesDialog({ categories, onChanged, onClose }: { categories: Category[]; onChanged: () => Promise<unknown>; onClose: () => void }) {
  const { root } = useWorkspace();
  const toast = useToast();
  const act = (work: () => Promise<unknown>, done?: string) =>
    toast.run(async () => {
      await work();
      await onChanged();
    }, done);
  const swap = (index: number, by: number) => {
    const ids = categories.map((category) => category.id);
    [ids[index], ids[index + by]] = [ids[index + by], ids[index]];
    return act(() => api.put(`${root}/categories/order`, { ids }));
  };

  return (
    <Dialog title="Categories" onClose={onClose}>
      <ul className="space-y-3">
        {categories.map((category, index) => (
          <li key={category.id}>
            <form
              className="flex flex-wrap items-center gap-1.5"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void act(
                  () => api.patch(`${root}/categories/${category.id}`, { name: form.get("name"), taxRateBps: toMinor(String(form.get("tax"))) }),
                  "Category saved",
                );
              }}
            >
              <Input name="name" required maxLength={80} defaultValue={category.name} aria-label="Category name" className="w-auto! min-w-0 flex-1" />
              <div className="relative w-22">
                <Input name="tax" type="number" required min="0" max="100" step="0.01" defaultValue={category.taxRateBps / 100} aria-label={`Tax for ${category.name}`} className="pr-7" />
                <span className="pointer-events-none absolute top-2.5 right-3 text-muted">%</span>
              </div>
              <Button type="submit" size="sm" variant="secondary">Save</Button>
              <span className="flex">
                <ActionButton size="sm" variant="ghost" disabled={index === 0} aria-label={`Move ${category.name} up`} action={() => swap(index, -1)}><ArrowUp className="size-4" /></ActionButton>
                <ActionButton size="sm" variant="ghost" disabled={index === categories.length - 1} aria-label={`Move ${category.name} down`} action={() => swap(index, 1)}><ArrowDown className="size-4" /></ActionButton>
                <ActionButton size="sm" variant="danger" aria-label={`Delete ${category.name}`} action={() => act(() => api.delete(`${root}/categories/${category.id}`), "Category deleted")}><Trash2 className="size-4" /></ActionButton>
              </span>
            </form>
          </li>
        ))}
      </ul>
      <form
        className="mt-6 grid grid-cols-[1fr_6rem_auto] items-end gap-2 border-t border-line pt-5"
        onSubmit={async (event) => {
          event.preventDefault();
          const element = event.currentTarget;
          const form = new FormData(element);
          if (await act(() => api.post(`${root}/categories`, { name: form.get("name"), taxRateBps: toMinor(String(form.get("tax"))) }), "Category added")) element.reset();
        }}
      >
        <Field label="New category"><Input name="name" required maxLength={80} placeholder="Mains" /></Field>
        <Field label="Tax %"><Input name="tax" type="number" required min="0" max="100" step="0.01" defaultValue="5" /></Field>
        <Button type="submit">Add</Button>
      </form>
    </Dialog>
  );
}
