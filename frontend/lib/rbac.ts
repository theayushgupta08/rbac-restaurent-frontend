import { Role, Country, User } from "@/types";

/**
 * Check if user has one of the required roles
 */
export function hasRole(user: User | null, allowedRoles: Role[]): boolean {
  if (!user) return false;
  return allowedRoles.includes(user.role);
}

/**
 * Check if user can access data from a specific country
 * ADMIN can access all countries
 * Others can only access their own country
 */
export function canAccessCountry(user: User | null, dataCountry: Country): boolean {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  return user.country === dataCountry;
}

/**
 * Check if user can place orders (checkout)
 */
export function canPlaceOrder(user: User | null): boolean {
  return hasRole(user, ["ADMIN", "MANAGER"]);
}

/**
 * Check if user can cancel orders
 */
export function canCancelOrder(user: User | null): boolean {
  return hasRole(user, ["ADMIN", "MANAGER"]);
}

/**
 * Check if user can update payment methods
 */
export function canUpdatePaymentMethod(user: User | null): boolean {
  return hasRole(user, ["ADMIN"]);
}

/**
 * Filter data by country based on user role
 */
export function filterByCountry<T extends { country: Country }>(
  user: User | null,
  data: T[]
): T[] {
  if (!user) return [];
  if (user.role === "ADMIN") return data;
  return data.filter((item) => item.country === user.country);
}

/**
 * Get user-friendly role name
 */
export function getRoleDisplayName(role: Role | string): string {
  return role.charAt(0) + role.slice(1).toLowerCase();
}
