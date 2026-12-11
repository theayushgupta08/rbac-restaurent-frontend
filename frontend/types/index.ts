export type Role =
  | "OWNER_ADMIN"
  | "KITCHEN"
  | "WAITER"
  | "CASHIER"
  | "ADMIN"
  | "MANAGER"
  | "MEMBER";
export type Country = "INDIA" | "AMERICA" | "India" | "America";

export interface StaffMembership {
  restaurantId: string;
  restaurantName: string;
  role: Role;
}

export interface User {
  id: string;
  email?: string;
  name: string;
  role: Role;
  country: Country;
  memberships?: StaffMembership[];
}

export interface Restaurant {
  id: string;
  name: string;
  country: Country;
  menu: MenuItem[];
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  restaurantId: string;
}

export interface CartItem {
  menuItem: MenuItem;
  quantity: number;
  restaurantId: string;
  restaurantName: string;
}

export interface Order {
  id: string;
  userId: string;
  userName: string;
  restaurantId: string;
  restaurantName: string;
  items: OrderItem[];
  total: number;
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "COMPLETED";
  paymentMethod: string;
  country: Country;
  createdAt: string;
}

export interface OrderItem {
  menuItemId: string;
  menuItemName: string;
  quantity: number;
  price: number;
}

export interface PaymentMethod {
  id: string;
  type: "CARD" | "UPI" | "NET_BANKING";
  last4?: string;
  last4Digits?: string; // Backend uses last4Digits
  isDefault: boolean;
  userId?: string;
  createdAt?: string;
}

export interface DashboardStats {
  totalRestaurants: number;
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
}

export interface MvpRestaurant {
  id: string;
  name: string;
  currencyCode: string;
  timezone: string;
  taxPricingMode: "INCLUSIVE" | "EXCLUSIVE";
  autoAcceptOrders: boolean;
  role: Role;
}

export interface MvpRestaurantSettings {
  id: string;
  name: string;
  currencyCode: string;
  timezone: string;
  taxPricingMode: "INCLUSIVE" | "EXCLUSIVE";
  autoAcceptOrders: boolean;
  menuCategories: Array<{
    id: string;
    name: string;
    taxRateBps: number;
    sortOrder: number;
    isActive: boolean;
  }>;
  menuItems: Array<{
    id: string;
    name: string;
    priceMinor: number;
    description: string | null;
    categoryId: string | null;
    taxRateBps: number | null;
    isAvailable: boolean;
    isActive: boolean;
  }>;
  tables: Array<{ id: string; name: string; isActive: boolean }>;
}

export interface MvpMenuItem {
  id: string;
  name: string;
  description: string | null;
  priceMinor: number;
  taxRateBps: number;
  category: { id: string; name: string } | null;
}

export interface MvpOrderItem {
  id: string;
  itemNameSnapshot: string;
  quantity: number;
  unitPriceMinorSnapshot: number;
  lineSubtotalMinor: number;
  taxRateBpsSnapshot: number;
  taxAmountMinor: number | null;
}

export interface MvpOrder {
  id: string;
  roundNumber: number;
  status:
    | "PENDING_APPROVAL"
    | "ACCEPTED"
    | "PREPARING"
    | "READY"
    | "SERVED"
    | "REJECTED"
    | "CANCELLED";
  autoAccepted: boolean;
  createdAt: string;
  notes: string | null;
  items: MvpOrderItem[];
  session?: {
    id: string;
    status: "OPEN" | "CLOSED";
    table: { id: string; name: string };
  };
}

export interface MvpTableSession {
  id: string;
  status: "OPEN" | "CLOSED";
  openedAt: string;
  closedAt: string | null;
  subtotalMinor: number | null;
  taxMinor: number | null;
  totalMinor: number | null;
  taxPricingModeSnapshot: "INCLUSIVE" | "EXCLUSIVE" | null;
  currencyCodeSnapshot: string | null;
  currencyCode?: string;
  subtotalPreviewMinor?: number;
  taxPreviewMinor?: number;
  totalPreviewMinor?: number;
  table: { id?: string; name: string };
  orders: MvpOrder[];
}
