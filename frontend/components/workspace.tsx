"use client";

import {
  Armchair,
  ChartColumn,
  CookingPot,
  CircleUserRound,
  QrCode,
  ReceiptText,
  Settings,
  UsersRound,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import useSWR, { useSWRConfig } from "swr";
import { api } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { useLive, type LiveEvent } from "@/lib/hooks";
import type { Restaurant, Role } from "@/lib/types";
import { AccountDialog } from "./account-dialog";
import { useAuth } from "./auth";
import { Logo } from "./brand";
import { LoadError, Loading, Select } from "./ui";

const NAV: Array<{ path: string; label: string; icon: typeof Armchair; roles: Role[] }> = [
  { path: "", label: "Overview", icon: ChartColumn, roles: ["OWNER_ADMIN"] },
  { path: "/floor", label: "Floor", icon: Armchair, roles: ["OWNER_ADMIN", "WAITER", "CASHIER"] },
  { path: "/kitchen", label: "Kitchen", icon: CookingPot, roles: ["OWNER_ADMIN", "KITCHEN"] },
  { path: "/bills", label: "Bills", icon: ReceiptText, roles: ["OWNER_ADMIN", "CASHIER"] },
  { path: "/menu", label: "Menu", icon: UtensilsCrossed, roles: ["OWNER_ADMIN", "KITCHEN"] },
  { path: "/tables", label: "Tables", icon: QrCode, roles: ["OWNER_ADMIN"] },
  { path: "/team", label: "Team", icon: UsersRound, roles: ["OWNER_ADMIN"] },
  { path: "/settings", label: "Settings", icon: Settings, roles: ["OWNER_ADMIN"] },
];

export const homePath = (restaurantId: string, role: Role) =>
  `/app/${restaurantId}${NAV.find((item) => item.roles.includes(role))!.path}`;

interface Workspace {
  restaurant: Restaurant;
  role: Role;
  /** API path of this restaurant. */
  root: string;
  /** Polling interval to use: slow while live updates arrive, fast otherwise. */
  pollMs: number;
  /** Re-reads every list of this restaurant. */
  refresh: () => Promise<unknown>;
}

const WorkspaceContext = createContext<Workspace | null>(null);

export function useWorkspace() {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error("useWorkspace needs a WorkspaceShell");
  return workspace;
}

/** What each event makes stale. */
const AFFECTED: Record<LiveEvent, RegExp> = {
  "order:created": /\/(orders|floor)$/,
  "order:updated": /\/(orders|floor)$/,
  "session:closed": /\/(orders|floor|bills.*|reports.*)$/,
  "service:requested": /\/floor$/,
  "service:resolved": /\/floor$/,
  "menu:updated": /\/menu$/,
  "floor:updated": /./,
};

export function WorkspaceShell({
  restaurantId,
  children,
}: {
  restaurantId: string;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const root = `/staff/restaurants/${restaurantId}`;
  const membership = user?.memberships.find((item) => item.restaurantId === restaurantId);
  const { data, error, mutate } = useSWR(membership ? root : null, api.get<Restaurant>);
  const { mutate: mutateAll } = useSWRConfig();

  const section = `/${pathname.split("/")[3] ?? ""}`.replace(/\/$/, "");
  const allowed =
    membership && NAV.some((item) => item.path === section && item.roles.includes(membership.role));

  useEffect(() => {
    if (user === null) router.replace("/login");
    else if (user && !membership) router.replace("/app");
    else if (membership && !allowed) router.replace(homePath(restaurantId, membership.role));
  }, [user, membership, allowed, restaurantId, router]);

  if (error && !data) {
    return (
      <main className="mx-auto max-w-lg p-6 pt-24">
        <LoadError error={error} retry={() => void mutate()} />
      </main>
    );
  }
  if (!membership || !allowed || !data) return <Loading label="Opening your restaurant" />;

  return (
    <LiveWorkspace
      restaurant={data}
      refresh={(pattern) =>
        mutateAll((key) => typeof key === "string" && key.startsWith(root) && pattern.test(key))
      }
      section={section}
    >
      {children}
    </LiveWorkspace>
  );
}

function LiveWorkspace({
  restaurant,
  refresh,
  section,
  children,
}: {
  restaurant: Restaurant;
  refresh: (pattern: RegExp) => Promise<unknown>;
  section: string;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const [accountOpen, setAccountOpen] = useState(false);
  // The phone tab bar scrolls when there are more than five tabs; keep the current one in sight.
  const phoneNav = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = phoneNav.current;
    const tab = nav?.querySelector<HTMLElement>("[aria-current=page]");
    if (nav && tab) nav.scrollLeft = tab.offsetLeft - (nav.clientWidth - tab.offsetWidth) / 2;
  }, [section]);
  const connected = useLive({ restaurantId: restaurant.id }, (event) => {
    void refresh(AFFECTED[event] ?? /./);
  });
  const base = `/app/${restaurant.id}`;
  const links = NAV.filter((item) => item.roles.includes(restaurant.role));
  const value: Workspace = useMemo(
    () => ({
      restaurant,
      role: restaurant.role,
      root: `/staff/restaurants/${restaurant.id}`,
      pollMs: connected ? 60_000 : 6_000,
      refresh: () => refresh(/./),
    }),
    // `refresh` only closes over the restaurant id and a stable SWR function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [restaurant, connected],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] print:block">
        <aside className="hidden flex-col bg-brand-deep text-white lg:sticky lg:top-0 lg:flex lg:h-dvh print:hidden">
          <Logo className="px-5 pt-6 pb-5" />
          <RestaurantPicker currentId={restaurant.id} />
          <nav aria-label="Workspace" className="mt-3 flex-1 overflow-y-auto px-3">
            {links.map((item) => (
              <Link
                key={item.path}
                href={`${base}${item.path}`}
                aria-current={section === item.path ? "page" : undefined}
                className="flex h-11 items-center gap-3 rounded-lg px-3 text-lg font-medium text-white/75 hover:bg-white/8 hover:text-white aria-[current=page]:bg-white/14 aria-[current=page]:text-white"
              >
                <item.icon className="size-5" aria-hidden />
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center justify-between gap-2 border-t border-white/12 p-4">
            <div className="min-w-0">
              <p className="truncate font-semibold">{user?.name}</p>
              <p className="text-sm text-white/65">{ROLE_LABEL[restaurant.role]}</p>
            </div>
            <AccountButton onClick={() => setAccountOpen(true)} />
          </div>
        </aside>

        <header className="flex items-center justify-between gap-3 bg-brand-deep px-4 py-3 text-white lg:hidden print:hidden">
          <RestaurantPicker currentId={restaurant.id} compact />
          <AccountButton onClick={() => setAccountOpen(true)} />
        </header>

        <div className="min-w-0">
          {!connected && <OfflineNotice />}
          <main className="mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-8 lg:pt-9 lg:pb-12 print:max-w-none print:p-0">
            {children}
          </main>
        </div>

        <nav
          ref={phoneNav}
          aria-label="Workspace"
          className="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] [scrollbar-width:none] lg:hidden print:hidden"
        >
          {links.map((item) => (
            <Link
              key={item.path}
              href={`${base}${item.path}`}
              aria-current={section === item.path ? "page" : undefined}
              className={`${links.length > 5 ? "shrink-0 basis-[22%]" : "flex-1"} flex flex-col items-center gap-0.5 pt-2.5 pb-2 text-sm font-semibold text-muted aria-[current=page]:text-brand aria-[current=page]:shadow-[inset_0_3px_0_var(--color-brand)]`}
            >
              <item.icon className="size-5" aria-hidden />
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      {accountOpen && <AccountDialog onClose={() => setAccountOpen(false)} />}
    </WorkspaceContext.Provider>
  );
}

function AccountButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Your account"
      className="grid size-10 shrink-0 place-items-center rounded-lg text-white/75 hover:bg-white/10 hover:text-white"
    >
      <CircleUserRound className="size-6" />
    </button>
  );
}

/** Shown after a short delay, so a normal page load does not flash it. */
function OfflineNotice() {
  return (
    <p
      role="status"
      className="animate-[rise_200ms_4s_both] bg-turmeric-wash px-4 py-2 text-center font-medium text-turmeric-ink print:hidden"
    >
      Live updates are reconnecting. This page still refreshes every few seconds.
    </p>
  );
}

function RestaurantPicker({ currentId, compact }: { currentId: string; compact?: boolean }) {
  const { user } = useAuth();
  const router = useRouter();
  const memberships = user?.memberships ?? [];
  const current = memberships.find((item) => item.restaurantId === currentId);
  if (memberships.length < 2) {
    return <p className={`truncate font-semibold ${compact ? "text-lg" : "px-5 text-lg"}`}>{current?.restaurantName}</p>;
  }
  return (
    <div className={compact ? "min-w-0 flex-1" : "px-3"}>
      <Select
        aria-label="Restaurant"
        value={currentId}
        onChange={(event) => {
          const next = memberships.find((item) => item.restaurantId === event.target.value)!;
          router.push(homePath(next.restaurantId, next.role));
        }}
        className="border-white/25! bg-brand-deep! text-white!"
      >
        {memberships.map((item) => (
          <option key={item.restaurantId} value={item.restaurantId}>
            {item.restaurantName}
          </option>
        ))}
      </Select>
    </div>
  );
}
