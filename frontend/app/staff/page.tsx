"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/contexts/AuthContext";
import { mvpApi } from "@/lib/mvp-api";
import {
  MvpOrder,
  MvpRestaurant,
  MvpRestaurantSettings,
  MvpTableSession,
  Role,
} from "@/types";

type DailySales = {
  date: string;
  currencyCode: string;
  totalSalesMinor: number;
  closedSessions: number;
  orders: number;
};

type StaffMember = {
  id: string;
  role: string;
  isActive: boolean;
  user: { id: string; name: string; email: string };
};

function money(amountMinor: number, currencyCode: string) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: currencyCode,
  }).format(amountMinor / 100);
}

function StaffWorkspace() {
  const { user } = useAuth();
  const [restaurants, setRestaurants] = useState<MvpRestaurant[]>([]);
  const [restaurantId, setRestaurantId] = useState("");
  const [settings, setSettings] = useState<MvpRestaurantSettings | null>(null);
  const [orders, setOrders] = useState<MvpOrder[]>([]);
  const [members, setMembers] = useState<StaffMember[]>([]);
  const [sessions, setSessions] = useState<MvpTableSession[]>([]);
  const [sales, setSales] = useState<DailySales | null>(null);
  const [createdQr, setCreatedQr] = useState<{ name: string; url: string } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [categoryTax, setCategoryTax] = useState("0");
  const [itemName, setItemName] = useState("");
  const [itemDescription, setItemDescription] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemCategoryId, setItemCategoryId] = useState("");
  const [itemTaxRate, setItemTaxRate] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState<"KITCHEN" | "WAITER" | "CASHIER">("KITCHEN");
  const [tableName, setTableName] = useState("");

  const activeRestaurant = restaurants.find((item) => item.id === restaurantId);
  const role = activeRestaurant?.role;
  const currencyCode = activeRestaurant?.currencyCode ?? settings?.currencyCode ?? "INR";
  const canApprove = role === "OWNER_ADMIN" || role === "KITCHEN";
  const canManage = role === "OWNER_ADMIN";
  const canSettle = role === "OWNER_ADMIN" || role === "CASHIER";

  const refreshWorkspace = useCallback(async () => {
    if (!restaurantId || !role) return;
    try {
      setError("");
      const tasks: Promise<void>[] = [];
      if (role === "OWNER_ADMIN") {
        tasks.push(
          mvpApi.getSettings(restaurantId).then(setSettings),
          mvpApi.getMembers(restaurantId).then(setMembers),
        );
      } else {
        setMembers([]);
      }
      if (role === "OWNER_ADMIN" || role === "KITCHEN" || role === "WAITER") {
        tasks.push(mvpApi.getOrders(restaurantId).then(setOrders));
      } else {
        setOrders([]);
      }
      if (role === "OWNER_ADMIN" || role === "CASHIER") {
        tasks.push(mvpApi.getOpenSessions(restaurantId).then(setSessions));
        tasks.push(mvpApi.getDailySales(restaurantId).then(setSales));
      } else {
        setSessions([]);
        setSales(null);
      }
      await Promise.all(tasks);
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not load restaurant workspace.",
      );
    }
  }, [restaurantId, role]);

  useEffect(() => {
    mvpApi
      .getRestaurants()
      .then((items) => {
        setRestaurants(items);
        const saved = window.localStorage.getItem("activeRestaurantId");
        setRestaurantId(
          items.some((item) => item.id === saved) ? saved! : items[0]?.id ?? "",
        );
      })
      .catch((caught: unknown) => {
        setError(
          caught instanceof Error
            ? caught.message
            : "Could not load restaurant access.",
        );
      });
  }, []);

  useEffect(() => {
    if (restaurantId) {
      window.localStorage.setItem("activeRestaurantId", restaurantId);
    }
    void refreshWorkspace();
    const timer = window.setInterval(() => void refreshWorkspace(), 5000);
    return () => window.clearInterval(timer);
  }, [restaurantId, refreshWorkspace]);

  const withFeedback = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(message);
      await refreshWorkspace();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "The action could not be completed.",
      );
    } finally {
      setBusy(false);
    }
  };

  const createCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void withFeedback(async () => {
      await mvpApi.createCategory(restaurantId, {
        name: categoryName.trim(),
        taxRateBps: Math.round(Number(categoryTax) * 100),
      });
      setCategoryName("");
      setCategoryTax("0");
    }, "Category added.");
  };

  const createMenuItem = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void withFeedback(async () => {
      await mvpApi.createMenuItem(restaurantId, {
        name: itemName.trim(),
        description: itemDescription.trim() || undefined,
        priceMinor: Math.round(Number(itemPrice) * 100),
        categoryId: itemCategoryId || undefined,
        taxRateBps:
          itemTaxRate === "" ? undefined : Math.round(Number(itemTaxRate) * 100),
      });
      setItemName("");
      setItemDescription("");
      setItemPrice("");
      setItemCategoryId("");
      setItemTaxRate("");
    }, "Menu item added.");
  };

  const createMember = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void withFeedback(async () => {
      await mvpApi.createMember(restaurantId, {
        name: staffName.trim(),
        email: staffEmail.trim(),
        password: staffPassword,
        role: staffRole,
      });
      setStaffName("");
      setStaffEmail("");
      setStaffPassword("");
    }, "Staff account created.");
  };

  const createTable = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void withFeedback(async () => {
      const table = await mvpApi.createTable(restaurantId, tableName.trim());
      setCreatedQr({ name: table.name, url: table.qrUrl });
      setTableName("");
    }, "Table created. Save its QR URL; the raw token is only shown once.");
  };

  const updateSettings = (
    update: Parameters<typeof mvpApi.updateSettings>[1],
    message: string,
  ) => {
    void withFeedback(() => mvpApi.updateSettings(restaurantId, update), message);
  };

  const updateOrder = (
    action: () => Promise<unknown>,
    message: string,
  ) => void withFeedback(action, message);

  const openOrders = useMemo(
    () => orders.filter((order) => order.status !== "CANCELLED" && order.status !== "REJECTED"),
    [orders],
  );

  if (!user) return null;

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-50 text-slate-900">
        <Navbar />
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-emerald-700">
                Restaurant operations
              </p>
              <h1 className="mt-2 text-3xl font-bold tracking-tight">Staff workspace</h1>
              <p className="mt-2 text-slate-600">
                Orders, kitchen progress, tables and settlement in one place.
              </p>
            </div>
            {restaurants.length > 0 && (
              <label className="block min-w-64 text-sm font-medium">
                Restaurant
                <select
                  value={restaurantId}
                  onChange={(event) => setRestaurantId(event.target.value)}
                  className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  {restaurants.map((restaurant) => (
                    <option key={restaurant.id} value={restaurant.id}>
                      {restaurant.name} · {restaurant.role.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {(error || notice) && (
            <div
              className={`mt-6 rounded-xl border px-4 py-3 text-sm ${
                error
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
              role="status"
            >
              {error || notice}
            </div>
          )}

          {!restaurants.length && !error && (
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-slate-600">
              This account has no restaurant membership yet. Ask an Owner/Admin to add you.
            </div>
          )}

          {activeRestaurant && (
            <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
              <section className="space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-xl font-semibold">{activeRestaurant.name}</h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Signed in as {user.name} · {role?.replace("_", " ")}
                      </p>
                    </div>
                    <button
                      onClick={() => void refreshWorkspace()}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50"
                    >
                      Refresh
                    </button>
                  </div>
                </div>

                {(canApprove || role === "WAITER") && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Order queue</h2>
                        <p className="text-sm text-slate-500">
                          New orders refresh automatically every few seconds.
                        </p>
                      </div>
                      <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-semibold">
                        {openOrders.length}
                      </span>
                    </div>
                    {openOrders.length === 0 ? (
                      <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                        No active orders.
                      </p>
                    ) : (
                      <div className="space-y-4">
                        {openOrders.map((order) => (
                          <article key={order.id} className="rounded-xl border border-slate-200 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <h3 className="font-semibold">
                                  Table {order.session?.table.name ?? "—"} · Round {order.roundNumber}
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">
                                  {new Date(order.createdAt).toLocaleTimeString()} ·{" "}
                                  {order.status.replaceAll("_", " ")}
                                  {order.autoAccepted ? " · auto-accepted" : ""}
                                </p>
                              </div>
                              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                                {order.status.replaceAll("_", " ")}
                              </span>
                            </div>
                            <ul className="mt-3 space-y-1 text-sm text-slate-700">
                              {order.items.map((item) => (
                                <li key={item.id}>
                                  {item.quantity} × {item.itemNameSnapshot}
                                </li>
                              ))}
                            </ul>
                            {order.notes && (
                              <p className="mt-3 rounded-lg bg-slate-50 p-2 text-sm text-slate-600">
                                Note: {order.notes}
                              </p>
                            )}
                            <div className="mt-4 flex flex-wrap gap-2">
                              {canApprove && order.status === "PENDING_APPROVAL" && (
                                <>
                                  <button
                                    disabled={busy}
                                    onClick={() =>
                                      updateOrder(
                                        () => mvpApi.approveOrder(restaurantId, order.id),
                                        "Order approved.",
                                      )
                                    }
                                    className="rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                                  >
                                    Approve
                                  </button>
                                  <button
                                    disabled={busy}
                                    onClick={() => {
                                      const reason = window.prompt("Reason for rejection (optional):") ?? "";
                                      updateOrder(
                                        () => mvpApi.rejectOrder(restaurantId, order.id, reason),
                                        "Order rejected.",
                                      );
                                    }}
                                    className="rounded-lg border border-rose-300 px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                </>
                              )}
                              {canApprove && order.status === "ACCEPTED" && (
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    updateOrder(
                                      () => mvpApi.updateOrderStatus(restaurantId, order.id, "PREPARING"),
                                      "Order moved to preparation.",
                                    )
                                  }
                                  className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                                >
                                  Start preparing
                                </button>
                              )}
                              {canApprove && order.status === "PREPARING" && (
                                <button
                                  disabled={busy}
                                  onClick={() =>
                                    updateOrder(
                                      () => mvpApi.updateOrderStatus(restaurantId, order.id, "READY"),
                                      "Order marked ready.",
                                    )
                                  }
                                  className="rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                                >
                                  Mark ready
                                </button>
                              )}
                              {(role === "WAITER" || role === "OWNER_ADMIN") &&
                                order.status === "READY" && (
                                  <button
                                    disabled={busy}
                                    onClick={() =>
                                      updateOrder(
                                        () => mvpApi.updateOrderStatus(restaurantId, order.id, "SERVED"),
                                        "Order marked served.",
                                      )
                                    }
                                    className="rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-50"
                                  >
                                    Mark served
                                  </button>
                                )}
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {canSettle && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-start justify-between">
                      <div>
                        <h2 className="text-lg font-semibold">Open table sessions</h2>
                        <p className="text-sm text-slate-500">
                          Cashier or Owner/Admin records cash and closes the session.
                        </p>
                      </div>
                    </div>
                    {sessions.length === 0 ? (
                      <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">
                        No open table sessions.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {sessions.map((session) => {
                          const readyToSettle =
                            session.orders.some((order) => order.status === "SERVED") &&
                            session.orders.every(
                              (order) =>
                                order.status === "SERVED" ||
                                order.status === "CANCELLED" ||
                                order.status === "REJECTED",
                            );
                          return (
                            <article
                              key={session.id}
                              className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                            >
                              <div>
                                <h3 className="font-semibold">Table {session.table.name}</h3>
                                <p className="mt-1 text-sm text-slate-500">
                                  {session.orders.length} order round(s) · opened{" "}
                                  {new Date(session.openedAt).toLocaleTimeString()}
                                </p>
                                <p className="mt-1 text-sm font-semibold">
                                  Current estimate:{" "}
                                  {money(
                                    session.totalPreviewMinor ?? 0,
                                    session.currencyCode ?? currencyCode,
                                  )}
                                </p>
                                <p className="mt-1 text-xs text-slate-500">
                                  {readyToSettle
                                    ? "Ready for cash settlement"
                                    : "Serve or cancel all orders before settlement"}
                                </p>
                              </div>
                              <button
                                disabled={busy || !readyToSettle}
                                onClick={() =>
                                  updateOrder(
                                    () => mvpApi.settleSession(restaurantId, session.id),
                                    "Cash recorded and table session closed.",
                                  )
                                }
                                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Record cash & close
                              </button>
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}

                {canManage && settings && (
                  <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div>
                      <h2 className="text-lg font-semibold">Restaurant setup</h2>
                      <p className="text-sm text-slate-500">
                        Configure pricing, menu, staff and QR table links.
                      </p>
                    </div>
                    <form
                      onSubmit={(event) => {
                        event.preventDefault();
                        const values = new FormData(event.currentTarget);
                        updateSettings(
                          {
                            name: String(values.get("restaurantName") ?? "").trim(),
                            currencyCode: String(values.get("currencyCode") ?? "").toUpperCase(),
                            timezone: String(values.get("timezone") ?? "").trim(),
                          },
                          "Restaurant details updated.",
                        );
                      }}
                      className="grid gap-3 sm:grid-cols-3"
                    >
                      <label className="text-sm font-medium">
                        Restaurant name
                        <input
                          name="restaurantName"
                          required
                          defaultValue={settings.name}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Currency
                        <input
                          name="currencyCode"
                          required
                          pattern="[A-Z]{3}"
                          defaultValue={settings.currencyCode}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 uppercase"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Time zone
                        <input
                          name="timezone"
                          required
                          defaultValue={settings.timezone}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <button
                        disabled={busy}
                        className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-3"
                      >
                        Save restaurant details
                      </button>
                    </form>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm font-medium">
                        Tax pricing
                        <select
                          value={settings.taxPricingMode}
                          onChange={(event) =>
                            updateSettings(
                              { taxPricingMode: event.target.value as "INCLUSIVE" | "EXCLUSIVE" },
                              "Tax pricing mode updated.",
                            )
                          }
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                        >
                          <option value="EXCLUSIVE">Add tax at checkout</option>
                          <option value="INCLUSIVE">Prices include tax</option>
                        </select>
                      </label>
                      <label className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 text-sm">
                        <input
                          type="checkbox"
                          checked={settings.autoAcceptOrders}
                          onChange={(event) =>
                            updateSettings(
                              { autoAcceptOrders: event.target.checked },
                              "Auto-accept setting updated.",
                            )
                          }
                          className="h-4 w-4 accent-emerald-700"
                        />
                        Auto-accept customer QR orders
                      </label>
                    </div>

                    <form onSubmit={createCategory} className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_160px_auto]">
                      <label className="text-sm font-medium">
                        New menu category
                        <input
                          required
                          value={categoryName}
                          onChange={(event) => setCategoryName(event.target.value)}
                          placeholder="e.g. Main courses"
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Tax rate (%)
                        <input
                          required
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={categoryTax}
                          onChange={(event) => setCategoryTax(event.target.value)}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <button disabled={busy} className="self-end rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                        Add category
                      </button>
                    </form>

                    <form onSubmit={createMenuItem} className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                      <label className="text-sm font-medium">
                        Item name
                        <input
                          required
                          value={itemName}
                          onChange={(event) => setItemName(event.target.value)}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Price ({currencyCode})
                        <input
                          required
                          type="number"
                          min="0"
                          step="0.01"
                          value={itemPrice}
                          onChange={(event) => setItemPrice(event.target.value)}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Category
                        <select
                          value={itemCategoryId}
                          onChange={(event) => setItemCategoryId(event.target.value)}
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                        >
                          <option value="">No category</option>
                          {settings.menuCategories.filter((category) => category.isActive).map((category) => (
                            <option key={category.id} value={category.id}>{category.name}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-sm font-medium">
                        Description
                        <input
                          value={itemDescription}
                          onChange={(event) => setItemDescription(event.target.value)}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Item tax override (%) · optional
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={itemTaxRate}
                          onChange={(event) => setItemTaxRate(event.target.value)}
                          placeholder="Use category rate"
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2">
                        Add menu item
                      </button>
                    </form>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {settings.menuItems.map((item) => (
                        <form
                          key={`${item.id}-${item.priceMinor}`}
                          onSubmit={(event) => {
                            event.preventDefault();
                            const values = new FormData(event.currentTarget);
                            void withFeedback(
                              () =>
                                mvpApi.updateMenuItem(restaurantId, item.id, {
                                  name: String(values.get("name") ?? "").trim(),
                                  description: String(values.get("description") ?? "").trim(),
                                  priceMinor: Math.round(Number(values.get("price")) * 100),
                                }),
                              "Menu item updated.",
                            );
                          }}
                          className="space-y-2 rounded-xl border border-slate-200 p-3 text-sm"
                        >
                          <label className="block font-medium">
                            Item name
                            <input name="name" required defaultValue={item.name} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5" />
                          </label>
                          <label className="block font-medium">
                            Price ({currencyCode})
                            <input name="price" required type="number" min="0" step="0.01" defaultValue={(item.priceMinor / 100).toFixed(2)} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5" />
                          </label>
                          <label className="block font-medium">
                            Description
                            <input name="description" defaultValue={item.description ?? ""} className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5" />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <button disabled={busy} className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                              Save
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void withFeedback(
                                  () =>
                                    mvpApi.updateMenuItem(restaurantId, item.id, {
                                      isAvailable: !item.isAvailable,
                                    }),
                                  item.isAvailable ? "Item marked sold out." : "Item is available again.",
                                )
                              }
                              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                            >
                              {item.isAvailable ? "Mark sold out" : "Make available"}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void withFeedback(
                                  () =>
                                    mvpApi.updateMenuItem(restaurantId, item.id, {
                                      isActive: !item.isActive,
                                    }),
                                  item.isActive ? "Menu item archived." : "Menu item restored.",
                                )
                              }
                              className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
                            >
                              {item.isActive ? "Archive" : "Restore"}
                            </button>
                          </div>
                        </form>
                      ))}
                    </div>

                    <form onSubmit={createMember} className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                      <label className="text-sm font-medium">
                        Staff name
                        <input
                          required
                          value={staffName}
                          onChange={(event) => setStaffName(event.target.value)}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Email
                        <input
                          required
                          type="email"
                          value={staffEmail}
                          onChange={(event) => setStaffEmail(event.target.value)}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Temporary password
                        <input
                          required
                          type="password"
                          minLength={8}
                          value={staffPassword}
                          onChange={(event) => setStaffPassword(event.target.value)}
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <label className="text-sm font-medium">
                        Role
                        <select
                          value={staffRole}
                          onChange={(event) => setStaffRole(event.target.value as typeof staffRole)}
                          className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                        >
                          <option value="KITCHEN">Kitchen</option>
                          <option value="WAITER">Waiter</option>
                          <option value="CASHIER">Cashier</option>
                        </select>
                      </label>
                      <button disabled={busy} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 sm:col-span-2">
                        Create staff account
                      </button>
                    </form>
                    <div className="space-y-2 border-t border-slate-100 pt-4">
                      <h3 className="font-semibold">Staff access</h3>
                      {members.map((member) => (
                        <div key={member.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                          <span>
                            <span className="font-medium">{member.user.name}</span>
                            <span className="ml-2 text-slate-500">{member.user.email}</span>
                          </span>
                          <span className="shrink-0 rounded-full bg-white px-2 py-1 text-xs font-semibold">
                            {member.role.replace("_", " ")}
                          </span>
                        </div>
                      ))}
                    </div>

                    <form onSubmit={createTable} className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_auto]">
                      <label className="text-sm font-medium">
                        New table
                        <input
                          required
                          value={tableName}
                          onChange={(event) => setTableName(event.target.value)}
                          placeholder="e.g. Table 4"
                          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2"
                        />
                      </label>
                      <button disabled={busy} className="self-end rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                        Create table QR link
                      </button>
                    </form>
                    {createdQr && (
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
                        <p className="font-semibold">{createdQr.name} QR URL</p>
                        <a className="mt-1 block break-all text-emerald-800 underline" href={createdQr.url}>
                          {createdQr.url}
                        </a>
                        <button
                          onClick={() => void navigator.clipboard.writeText(createdQr.url)}
                          className="mt-3 rounded-lg border border-emerald-300 px-3 py-2 font-semibold text-emerald-900"
                        >
                          Copy QR URL
                        </button>
                      </div>
                    )}
                    <div className="space-y-2 border-t border-slate-100 pt-4">
                      <h3 className="font-semibold">Tables</h3>
                      {settings.tables.map((table) => (
                        <div key={table.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-sm">
                          <span>
                            {table.name}
                            {!table.isActive && <span className="ml-2 text-xs text-rose-700">Disabled</span>}
                          </span>
                          <span className="flex gap-3">
                            <button
                              onClick={() =>
                                void withFeedback(async () => {
                                  const result = await mvpApi.rotateQr(restaurantId, table.id);
                                  setCreatedQr({ name: result.name, url: result.qrUrl });
                                }, "A new QR URL was generated. The previous QR is now invalid.")
                              }
                              className="font-semibold text-emerald-800 hover:underline"
                            >
                              Rotate QR
                            </button>
                            <button
                              onClick={() =>
                                void withFeedback(
                                  () =>
                                    mvpApi.updateTable(restaurantId, table.id, {
                                      isActive: !table.isActive,
                                    }),
                                  table.isActive ? "Table disabled." : "Table enabled.",
                                )
                              }
                              className="font-semibold text-slate-700 hover:underline"
                            >
                              {table.isActive ? "Disable" : "Enable"}
                            </button>
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </section>

              <aside className="space-y-5">
                {sales && canSettle && (
                  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="text-lg font-semibold">Today&apos;s sales</h2>
                    <p className="mt-3 text-3xl font-bold">
                      {money(sales.totalSalesMinor, sales.currencyCode)}
                    </p>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-slate-500">Closed sessions</p>
                        <p className="mt-1 text-xl font-semibold">{sales.closedSessions}</p>
                      </div>
                      <div className="rounded-lg bg-slate-50 p-3">
                        <p className="text-slate-500">Order rounds</p>
                        <p className="mt-1 text-xl font-semibold">{sales.orders}</p>
                      </div>
                    </div>
                  </section>
                )}
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-lg font-semibold">Your permissions</h2>
                  <ul className="mt-3 space-y-2 text-sm text-slate-600">
                    {permissionSummary(role).map((item) => (
                      <li key={item} className="flex gap-2">
                        <span className="text-emerald-700">✓</span>{item}
                      </li>
                    ))}
                  </ul>
                  {role === "WAITER" && (
                    <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                      Waiters cannot record payment or close table sessions.
                    </p>
                  )}
                </section>
                <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-500 shadow-sm">
                  <p className="font-semibold text-slate-700">Live updates</p>
                  <p className="mt-1">
                    This workspace refreshes every five seconds. Use Refresh to sync immediately.
                  </p>
                </section>
              </aside>
            </div>
          )}
        </main>
      </div>
    </ProtectedRoute>
  );
}

function permissionSummary(role?: Role) {
  switch (role) {
    case "OWNER_ADMIN":
      return ["Manage menu, staff, tables and restaurant settings", "Approve and monitor every order", "Collect cash and close table sessions"];
    case "KITCHEN":
      return ["Approve or reject customer QR orders", "Move accepted orders through preparation and ready"];
    case "WAITER":
      return ["View orders and mark ready orders as served", "Cannot approve orders or close sessions"];
    case "CASHIER":
      return ["View open sessions and daily sales", "Record cash payment and close served sessions"];
    default:
      return ["Ask an Owner/Admin to assign a restaurant role"];
  }
}

export default function StaffPage() {
  return <StaffWorkspace />;
}
