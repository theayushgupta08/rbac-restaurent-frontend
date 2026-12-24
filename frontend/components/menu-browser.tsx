"use client";

import { Minus, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { imageUrl } from "@/lib/api";
import { setQuantity } from "@/lib/cart";
import { money } from "@/lib/format";
import type { Cart, GuestMenu } from "@/lib/types";
import { DietMark } from "./diet-mark";
import { Input } from "./ui";

type Dish = GuestMenu["items"][number];

export function Stepper({
  name,
  quantity,
  onChange,
}: {
  name: string;
  quantity: number;
  onChange: (quantity: number) => void;
}) {
  const button =
    "grid size-10 place-items-center rounded-lg text-brand hover:bg-brand-wash disabled:opacity-40";
  return (
    <div className="flex items-center rounded-lg border border-brand-mid/50 bg-paper">
      <button type="button" className={button} onClick={() => onChange(quantity - 1)} aria-label={`One less ${name}`}>
        <Minus className="size-4" />
      </button>
      <span className="min-w-6 text-center font-bold" aria-live="polite">
        {quantity}
      </span>
      <button
        type="button"
        className={button}
        onClick={() => onChange(quantity + 1)}
        disabled={quantity >= 50}
        aria-label={`One more ${name}`}
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}

/** The menu with search and add-to-order controls, for guests and waiters. */
export function MenuBrowser({
  menu,
  currency,
  cart,
  onCart,
  stickyTop,
}: {
  menu: Pick<GuestMenu, "categories" | "items">;
  currency: string;
  cart: Cart;
  onCart: (cart: Cart) => void;
  /** Tailwind class for where the filter bar sticks. */
  stickyTop: string;
}) {
  const [query, setQuery] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const hasDiets = menu.items.some((item) => item.diet);

  const sections = useMemo(() => {
    const text = query.trim().toLowerCase();
    const visible = menu.items.filter(
      (item) =>
        (!vegOnly || item.diet === "VEG" || item.diet === "VEGAN") &&
        (!text || `${item.name} ${item.description ?? ""}`.toLowerCase().includes(text)),
    );
    const featured = text ? [] : visible.filter((item) => item.isFeatured && item.isAvailable);
    return [
      { id: "featured", name: "House favourites", items: featured },
      ...menu.categories.map((category) => ({
        id: category.id,
        name: category.name,
        items: visible.filter((item) => item.categoryId === category.id),
      })),
      {
        id: "other",
        name: menu.categories.length ? "More" : "Menu",
        items: visible.filter((item) => !item.categoryId),
      },
    ].filter((section) => section.items.length);
  }, [menu, query, vegOnly]);

  return (
    <div>
      <div className={`sticky z-10 -mx-4 bg-ground px-4 pt-3 ${stickyTop}`}>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3 left-3 size-5 text-muted" aria-hidden />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search the menu"
              aria-label="Search the menu"
              className="pl-10"
            />
          </div>
          {hasDiets && (
            <button
              type="button"
              aria-pressed={vegOnly}
              onClick={() => setVegOnly(!vegOnly)}
              className={`flex h-11 items-center gap-2 rounded-lg border px-3 font-semibold ${
                vegOnly ? "border-leaf bg-leaf-wash" : "border-line bg-paper"
              }`}
            >
              <DietMark diet="VEG" />
              Veg only
            </button>
          )}
        </div>
        <nav aria-label="Menu sections" className="-mx-4 flex gap-5 overflow-x-auto px-4 [scrollbar-width:none]">
          {sections.map((section) => (
            <a
              key={section.id}
              href={`#section-${section.id}`}
              className="py-3 font-semibold whitespace-nowrap text-muted hover:text-brand"
            >
              {section.name}
            </a>
          ))}
        </nav>
        <div className="-mx-4 h-px bg-line" />
      </div>

      {sections.length === 0 && (
        <p className="py-16 text-center text-muted">
          {menu.items.length ? "No dish matches that." : "The menu is being prepared. Please check back soon."}
        </p>
      )}
      {sections.map((section) => (
        <section key={section.id} id={`section-${section.id}`} className="scroll-mt-44 pt-7">
          <h2 className="display text-2xl">{section.name}</h2>
          <ul className="mt-2 divide-y divide-line">
            {section.items.map((item) => (
              <DishRow
                key={item.id}
                item={item}
                currency={currency}
                quantity={cart[item.id]?.quantity ?? 0}
                onQuantity={(quantity) => onCart(setQuantity(cart, item.id, quantity))}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function DishRow({
  item,
  currency,
  quantity,
  onQuantity,
}: {
  item: Dish;
  currency: string;
  quantity: number;
  onQuantity: (quantity: number) => void;
}) {
  return (
    <li className="flex gap-4 py-4">
      <div className={`min-w-0 flex-1 ${item.isAvailable ? "" : "opacity-55"}`}>
        <h3 className="flex items-start gap-2 text-lg leading-snug font-semibold">
          {item.diet && (
            <span className="pt-1">
              <DietMark diet={item.diet} />
            </span>
          )}
          {item.name}
        </h3>
        {item.description && <p className="mt-0.5 leading-snug text-muted">{item.description}</p>}
        <p className="mt-1.5 text-lg font-bold">{money(item.priceMinor, currency)}</p>
      </div>
      <div className="flex w-32 shrink-0 flex-col items-end justify-center gap-2">
        {item.imageId && (
          // Served pre-compressed by the API, so the image optimizer adds nothing.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl(item.imageId)}
            alt=""
            loading="lazy"
            className={`aspect-4/3 w-32 rounded-lg object-cover ${item.isAvailable ? "" : "grayscale"}`}
          />
        )}
        {!item.isAvailable ? (
          <span className="font-semibold text-muted">Sold out</span>
        ) : quantity ? (
          <Stepper name={item.name} quantity={quantity} onChange={onQuantity} />
        ) : (
          <button
            type="button"
            onClick={() => onQuantity(1)}
            aria-label={`Add ${item.name}`}
            className="flex h-10.5 items-center gap-1.5 rounded-lg border border-brand-mid/50 bg-paper px-4 font-semibold text-brand hover:bg-brand-wash"
          >
            <Plus className="size-4" /> Add
          </button>
        )}
      </div>
    </li>
  );
}
