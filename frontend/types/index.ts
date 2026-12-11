export type Role = "ADMIN" | "MANAGER" | "MEMBER";
export type Country = "INDIA" | "AMERICA";

export interface User {
  id: string;
  name: string;
  role: Role;
  country: Country;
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
