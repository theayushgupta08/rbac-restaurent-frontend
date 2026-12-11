import axios from "axios";
import { API_BASE_URL } from "./constants";
import {
  MvpMenuItem,
  MvpOrder,
  MvpRestaurant,
  MvpRestaurantSettings,
  MvpTableSession,
  StaffMembership,
} from "@/types";

const client = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

function data<T>(response: { data: { data?: T } | T }): T {
  const body = response.data;
  if (body && typeof body === "object" && "data" in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

export const mvpApi = {
  setupOwner: async (account: {
    ownerName: string;
    ownerEmail: string;
    ownerPassword: string;
    restaurantName: string;
    country: "India" | "America";
    currencyCode: string;
    timezone: string;
  }) => data(await client.post("/setup/owner", account)),

  getRestaurants: async () =>
    data<MvpRestaurant[]>(await client.get("/staff/restaurants")),

  getSettings: async (restaurantId: string) =>
    data<MvpRestaurantSettings>(
      await client.get(`/staff/restaurants/${restaurantId}`),
    ),

  updateSettings: async (
    restaurantId: string,
    updates: {
      name?: string;
      currencyCode?: string;
      timezone?: string;
      taxPricingMode?: "INCLUSIVE" | "EXCLUSIVE";
      autoAcceptOrders?: boolean;
    },
  ) =>
    data<Pick<
      MvpRestaurantSettings,
      "id" | "name" | "currencyCode" | "timezone" | "taxPricingMode" | "autoAcceptOrders"
    >>(
      await client.patch(`/staff/restaurants/${restaurantId}`, updates),
    ),

  getMembers: async (restaurantId: string) =>
    data<Array<{ id: string; role: string; isActive: boolean; user: { id: string; name: string; email: string } }>>(
      await client.get(`/staff/restaurants/${restaurantId}/members`),
    ),

  createMember: async (
    restaurantId: string,
    member: { name: string; email: string; password: string; role: StaffMembership["role"] },
  ) =>
    data(await client.post(`/staff/restaurants/${restaurantId}/members`, member)),

  createCategory: async (
    restaurantId: string,
    category: { name: string; taxRateBps: number; sortOrder?: number },
  ) =>
    data(
      await client.post(
        `/staff/restaurants/${restaurantId}/categories`,
        category,
      ),
    ),

  createMenuItem: async (
    restaurantId: string,
    item: {
      name: string;
      description?: string;
      priceMinor: number;
      categoryId?: string;
      taxRateBps?: number;
    },
  ) =>
    data(
      await client.post(
        `/staff/restaurants/${restaurantId}/menu-items`,
        item,
      ),
    ),

  updateMenuItem: async (
    restaurantId: string,
    itemId: string,
    updates: {
      name?: string;
      description?: string;
      priceMinor?: number;
      categoryId?: string;
      taxRateBps?: number;
      isAvailable?: boolean;
      isActive?: boolean;
    },
  ) =>
    data(
      await client.patch(
        `/staff/restaurants/${restaurantId}/menu-items/${itemId}`,
        updates,
      ),
    ),

  getTables: async (restaurantId: string) =>
    data<Array<{ id: string; name: string; isActive: boolean }>>(
      await client.get(`/staff/restaurants/${restaurantId}/tables`),
    ),

  createTable: async (restaurantId: string, name: string) =>
    data<{ id: string; name: string; qrToken: string; qrUrl: string }>(
      await client.post(`/staff/restaurants/${restaurantId}/tables`, { name }),
    ),

  updateTable: async (
    restaurantId: string,
    tableId: string,
    updates: { name?: string; isActive?: boolean },
  ) =>
    data(
      await client.patch(
        `/staff/restaurants/${restaurantId}/tables/${tableId}`,
        updates,
      ),
    ),

  rotateQr: async (restaurantId: string, tableId: string) =>
    data<{ id: string; name: string; qrToken: string; qrUrl: string }>(
      await client.post(
        `/staff/restaurants/${restaurantId}/tables/${tableId}/rotate-qr`,
      ),
    ),

  getOrders: async (restaurantId: string) =>
    data<MvpOrder[]>(
      await client.get(`/staff/restaurants/${restaurantId}/orders`),
    ),

  approveOrder: async (restaurantId: string, orderId: string) =>
    data(
      await client.post(
        `/staff/restaurants/${restaurantId}/orders/${orderId}/approve`,
      ),
    ),

  rejectOrder: async (
    restaurantId: string,
    orderId: string,
    reason?: string,
  ) =>
    data(
      await client.post(
        `/staff/restaurants/${restaurantId}/orders/${orderId}/reject`,
        { reason },
      ),
    ),

  updateOrderStatus: async (
    restaurantId: string,
    orderId: string,
    status: MvpOrder["status"],
  ) =>
    data(
      await client.patch(
        `/staff/restaurants/${restaurantId}/orders/${orderId}/status`,
        { status },
      ),
    ),

  getOpenSessions: async (restaurantId: string) =>
    data<MvpTableSession[]>(
      await client.get(`/staff/restaurants/${restaurantId}/sessions`),
    ),

  settleSession: async (restaurantId: string, sessionId: string) =>
    data(
      await client.post(
        `/staff/restaurants/${restaurantId}/sessions/${sessionId}/settle`,
      ),
    ),

  getDailySales: async (restaurantId: string) =>
    data<{
      date: string;
      currencyCode: string;
      totalSalesMinor: number;
      closedSessions: number;
      orders: number;
    }>(
      await client.get(`/staff/restaurants/${restaurantId}/sales/daily`),
    ),

  getQrMenu: async (token: string) =>
    data<{
      restaurant: {
        id: string;
        name: string;
        currencyCode: string;
        taxPricingMode: "INCLUSIVE" | "EXCLUSIVE";
      };
      table: { id: string; name: string };
      sessionId: string | null;
      menuItems: MvpMenuItem[];
    }>(await client.get(`/public/qr/${token}`)),

  startGuestSession: async (token: string) =>
    data<MvpTableSession>(await client.post(`/public/qr/${token}/session`)),

  getPublicSession: async (token: string, sessionId: string) =>
    data<MvpTableSession>(
      await client.get(`/public/qr/${token}/sessions/${sessionId}`),
    ),

  submitGuestOrder: async (
    token: string,
    order: {
      sessionId: string;
      idempotencyKey: string;
      items: Array<{ menuItemId: string; quantity: number }>;
    },
  ) =>
    data<{ sessionId: string; order: MvpOrder; duplicate: boolean }>(
      await client.post(`/public/qr/${token}/orders`, order),
    ),

  cancelGuestOrder: async (token: string, orderId: string) =>
    data(await client.post(`/public/qr/${token}/orders/${orderId}/cancel`)),

  getPaidBill: async (token: string, sessionId: string) =>
    data<MvpTableSession & {
      restaurant: { name: string; currencyCode: string };
      payment: { amountMinor: number; method: string; createdAt: string };
    }>(
      await client.get(
        `/public/qr/${token}/sessions/${sessionId}/bill`,
      ),
    ),
};
