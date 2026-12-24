export type Role = "OWNER_ADMIN" | "KITCHEN" | "WAITER" | "CASHIER";
export type Diet = "VEG" | "EGG" | "NON_VEG" | "VEGAN";
export type PaymentMethod = "CASH" | "UPI" | "CARD";
export type TaxMode = "INCLUSIVE" | "EXCLUSIVE";
export type OrderStatus =
  | "PENDING_APPROVAL"
  | "ACCEPTED"
  | "PREPARING"
  | "READY"
  | "SERVED"
  | "REJECTED"
  | "CANCELLED";

export interface User {
  id: string;
  name: string;
  email: string;
  memberships: Array<{ restaurantId: string; restaurantName: string; role: Role }>;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface Restaurant {
  id: string;
  name: string;
  currencyCode: string;
  timezone: string;
  taxPricingMode: TaxMode;
  autoAcceptOrders: boolean;
  address: string | null;
  phone: string | null;
  taxId: string | null;
  upiId: string | null;
  role: Role;
}

export interface Category {
  id: string;
  name: string;
  taxRateBps: number;
  isActive: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string | null;
  priceMinor: number;
  taxRateBps: number | null;
  categoryId: string | null;
  diet: Diet | null;
  isFeatured: boolean;
  isAvailable: boolean;
  isActive: boolean;
  imageId: string | null;
}

export interface Menu {
  categories: Category[];
  items: MenuItem[];
}

export interface OrderLine {
  id: string;
  menuItemId: string | null;
  itemNameSnapshot: string;
  quantity: number;
  note: string | null;
  unitPriceMinorSnapshot: number;
  lineSubtotalMinor: number;
}

export interface Order {
  id: string;
  roundNumber: number;
  status: OrderStatus;
  autoAccepted: boolean;
  notes: string | null;
  rejectionReason: string | null;
  createdAt: string;
  approvedAt: string | null;
  readyAt: string | null;
  updatedAt: string;
  placedBy: { name: string } | null;
  items: OrderLine[];
}

export interface KitchenOrder extends Order {
  session: { table: { id: string; name: string } };
}

export interface Bill {
  subtotalMinor: number;
  taxMinor: number;
  totalMinor: number;
  taxByRate: Array<{ rateBps: number; amountMinor: number }>;
}

export interface TableSession {
  id: string;
  status: "OPEN" | "CLOSED";
  openedAt: string;
  closedAt: string | null;
  billNumber: number | null;
  currencyCode: string;
  taxPricingMode: TaxMode;
  table: { id: string; name: string };
  orders: Order[];
  bill: Bill;
  payment: {
    amountMinor: number;
    method: PaymentMethod;
    reference: string | null;
    createdAt: string;
  } | null;
}

export interface ServiceRequest {
  id: string;
  type: "ASSISTANCE" | "BILL";
  createdAt: string;
}

export interface FloorTable {
  id: string;
  name: string;
  requests: ServiceRequest[];
  session: TableSession | null;
}

export interface TableQr {
  id: string;
  name: string;
  isActive: boolean;
  qrUrl: string | null;
}

export interface Team {
  members: Array<{
    id: string;
    role: Role;
    isActive: boolean;
    user: { id: string; name: string; email: string };
  }>;
  invites: Array<{ id: string; name: string; role: Role; expiresAt: string }>;
}

export interface SalesReport {
  from: string;
  to: string;
  currencyCode: string;
  totalMinor: number;
  taxMinor: number;
  bills: number;
  days: Array<{ date: string; totalMinor: number; taxMinor: number; bills: number }>;
  hours: Array<{ hour: number; totalMinor: number }>;
  methods: Array<{ method: PaymentMethod; totalMinor: number; bills: number }>;
  topItems: Array<{ name: string; quantity: number; totalMinor: number }>;
}

/** Business details printed on a receipt. */
export type ReceiptIssuer = Pick<Restaurant, "name" | "address" | "phone" | "taxId">;

export interface GuestMenu extends Omit<Menu, "categories" | "items"> {
  restaurant: ReceiptIssuer & Pick<Restaurant, "currencyCode" | "taxPricingMode" | "upiId">;
  table: { id: string; name: string };
  categories: Array<Omit<Category, "isActive">>;
  items: Array<Omit<MenuItem, "isActive">>;
}

export interface CartLine {
  quantity: number;
  note?: string;
}
export type Cart = Record<string, CartLine>;
