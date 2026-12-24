"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import type { Diet } from "@/lib/types";
import { DietMark } from "./diet-mark";

const DISHES: Array<{ name: string; price: number; diet: Diet }> = [
  { name: "Paneer tikka", price: 310, diet: "VEG" },
  { name: "Butter chicken", price: 420, diet: "NON_VEG" },
  { name: "Garlic naan", price: 80, diet: "VEG" },
  { name: "Sweet lassi", price: 110, diet: "VEG" },
];

interface DemoTicket {
  id: number;
  dish: (typeof DISHES)[number];
}

/** A working miniature of the product: tap a dish and the kitchen gets it. */
export function HeroDemo() {
  const [tickets, setTickets] = useState<DemoTicket[]>([{ id: 0, dish: DISHES[0] }]);
  const [total, setTotal] = useState(DISHES[0].price);
  const order = (dish: DemoTicket["dish"]) => {
    setTickets((current) => [{ id: current[0].id + 1, dish }, ...current].slice(0, 3));
    setTotal((current) => current + dish.price);
  };

  return (
    <div className="grid grid-cols-[1.15fr_1fr] items-start gap-4 sm:gap-8">
      <div className="rounded-[1.75rem] border-[6px] border-[#130720] bg-ground p-3 text-ink shadow-2xl sm:p-4">
        <p className="text-muted">Table 7</p>
        <p className="display text-xl sm:text-2xl">Tap a dish</p>
        <ul className="mt-2 divide-y divide-line">
          {DISHES.map((dish) => (
            <li key={dish.name} className="flex items-center justify-between gap-2 py-3">
              <div>
                <p className="leading-tight font-semibold sm:text-lg">{dish.name}</p>
                <p className="mt-0.5 flex items-center gap-1.5 text-muted"><DietMark diet={dish.diet} /> ₹{dish.price}</p>
              </div>
              <button
                type="button"
                onClick={() => order(dish)}
                aria-label={`Order ${dish.name}`}
                className="grid size-11 shrink-0 place-items-center rounded-lg bg-brand text-white hover:bg-brand-mid active:scale-95"
              >
                <Plus className="size-5" />
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-1 flex justify-between rounded-lg bg-brand-wash px-3 py-2.5 text-lg font-bold">
          <span>Bill</span>
          <span aria-live="polite">₹{total.toLocaleString("en-IN")}</span>
        </p>
      </div>
      <div className="pt-6">
        <p className="mb-2 font-semibold text-white/75">In your kitchen</p>
        <div className="mb-3 h-2 rounded-full bg-white/25" />
        <div className="space-y-3" aria-live="polite">
          {tickets.map((ticket, index) => (
            <div key={ticket.id} className="ticket animate-print rounded-t-md" style={{ opacity: 1 - index * 0.25 }}>
              <p className="flex justify-between rounded-t-md bg-turmeric px-3 py-1.5 font-bold">
                <span>Table 7</span>
                <span>{index === 0 ? "Now" : ""}</span>
              </p>
              <p className="px-3 pt-2 pb-3 leading-tight font-semibold sm:text-lg">1 {ticket.dish.name}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
