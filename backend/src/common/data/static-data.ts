import { User, UserRole, Country, Restaurant, MenuItem, Order, OrderStatus, OrderItem, PaymentMethod, PaymentMethodType, TaxPricingMode } from '@prisma/client';

// Static mock data - replaces database
export const staticUsers: Omit<User, 'password'>[] = [
  {
    id: '1',
    name: 'Nick Fury',
    email: 'nick.fury@example.com',
    role: UserRole.ADMIN,
    country: Country.India,
    createdAt: new Date('2024-01-01'),
  },
  {
    id: '2',
    name: 'Captain Marvel',
    email: 'captain.marvel@example.com',
    role: UserRole.MANAGER,
    country: Country.India,
    createdAt: new Date('2024-01-02'),
  },
  {
    id: '3',
    name: 'Captain America',
    email: 'captain.america@example.com',
    role: UserRole.MANAGER,
    country: Country.America,
    createdAt: new Date('2024-01-02'),
  },
  {
    id: '4',
    name: 'Thanos',
    email: 'thanos@example.com',
    role: UserRole.MEMBER,
    country: Country.India,
    createdAt: new Date('2024-01-03'),
  },
  {
    id: '5',
    name: 'Thor',
    email: 'thor@example.com',
    role: UserRole.MEMBER,
    country: Country.India,
    createdAt: new Date('2024-01-03'),
  },
  {
    id: '6',
    name: 'Travis',
    email: 'travis@example.com',
    role: UserRole.MEMBER,
    country: Country.America,
    createdAt: new Date('2024-01-03'),
  },
];

// All users have password: password123
const passwordHash = '$2b$10$JNDEUlLFdXlr.PdqrwtVcuYlYsEdIPrbc3EF1X/b0YuCFXRg2.2YS';

export const staticUsersWithPassword: User[] = [
  {
    ...staticUsers[0],
    password: passwordHash,
  },
  {
    ...staticUsers[1],
    password: passwordHash,
  },
  {
    ...staticUsers[2],
    password: passwordHash,
  },
  {
    ...staticUsers[3],
    password: passwordHash,
  },
  {
    ...staticUsers[4],
    password: passwordHash,
  },
  {
    ...staticUsers[5],
    password: passwordHash,
  },
];

export const staticRestaurants: Restaurant[] = [
  {
    id: 'r1',
    name: 'Spice Garden',
    country: Country.India,
    isActive: true,
    currencyCode: 'INR',
    timezone: 'Asia/Kolkata',
    taxPricingMode: TaxPricingMode.EXCLUSIVE,
    autoAcceptOrders: false,
  },
  {
    id: 'r2',
    name: 'Tandoor Express',
    country: Country.India,
    isActive: true,
    currencyCode: 'INR',
    timezone: 'Asia/Kolkata',
    taxPricingMode: TaxPricingMode.EXCLUSIVE,
    autoAcceptOrders: false,
  },
  {
    id: 'r3',
    name: 'Burger Palace',
    country: Country.America,
    isActive: true,
    currencyCode: 'USD',
    timezone: 'UTC',
    taxPricingMode: TaxPricingMode.EXCLUSIVE,
    autoAcceptOrders: false,
  },
  {
    id: 'r4',
    name: 'Pizza Corner',
    country: Country.America,
    isActive: true,
    currencyCode: 'USD',
    timezone: 'UTC',
    taxPricingMode: TaxPricingMode.EXCLUSIVE,
    autoAcceptOrders: false,
  },
];

export const staticMenuItems: MenuItem[] = [
  // India Restaurant 1
  {
    id: 'm1',
    restaurantId: 'r1',
    name: 'Butter Chicken',
    description: null,
    categoryId: null,
    price: 350.00 as any,
    priceMinor: 35000,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  {
    id: 'm2',
    restaurantId: 'r1',
    name: 'Biryani',
    description: null,
    categoryId: null,
    price: 280.00 as any,
    priceMinor: 28000,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  {
    id: 'm3',
    restaurantId: 'r1',
    name: 'Naan',
    description: null,
    categoryId: null,
    price: 40.00 as any,
    priceMinor: 4000,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  // India Restaurant 2
  {
    id: 'm4',
    restaurantId: 'r2',
    name: 'Paneer Tikka',
    description: null,
    categoryId: null,
    price: 320.00 as any,
    priceMinor: 32000,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  {
    id: 'm5',
    restaurantId: 'r2',
    name: 'Dal Makhani',
    description: null,
    categoryId: null,
    price: 200.00 as any,
    priceMinor: 20000,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  {
    id: 'm6',
    restaurantId: 'r2',
    name: 'Gulab Jamun',
    description: null,
    categoryId: null,
    price: 80.00 as any,
    priceMinor: 8000,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  // America Restaurant 1
  {
    id: 'm7',
    restaurantId: 'r3',
    name: 'Classic Burger',
    description: null,
    categoryId: null,
    price: 8.99 as any,
    priceMinor: 899,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  {
    id: 'm8',
    restaurantId: 'r3',
    name: 'Cheese Burger',
    description: null,
    categoryId: null,
    price: 9.99 as any,
    priceMinor: 999,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  {
    id: 'm9',
    restaurantId: 'r3',
    name: 'French Fries',
    description: null,
    categoryId: null,
    price: 4.99 as any,
    priceMinor: 499,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  // America Restaurant 2
  {
    id: 'm10',
    restaurantId: 'r4',
    name: 'Margherita Pizza',
    description: null,
    categoryId: null,
    price: 12.99 as any,
    priceMinor: 1299,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  {
    id: 'm11',
    restaurantId: 'r4',
    name: 'Pepperoni Pizza',
    description: null,
    categoryId: null,
    price: 14.99 as any,
    priceMinor: 1499,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
  {
    id: 'm12',
    restaurantId: 'r4',
    name: 'Garlic Bread',
    description: null,
    categoryId: null,
    price: 5.99 as any,
    priceMinor: 599,
    taxRateBps: null,
    isAvailable: true,
    isActive: true,
  },
];

// In-memory storage for orders (simulating database)
export let staticOrders: Order[] = [];

export let staticOrderItems: OrderItem[] = [];

// Helper functions to manage orders
export function addOrder(order: Order) {
  staticOrders.push(order);
  return order;
}

export function updateOrder(orderId: string, updates: Partial<Order>) {
  const index = staticOrders.findIndex(o => o.id === orderId);
  if (index !== -1) {
    staticOrders[index] = { ...staticOrders[index], ...updates, updatedAt: new Date() };
    return staticOrders[index];
  }
  return null;
}

export function addOrderItem(item: OrderItem) {
  staticOrderItems.push(item);
  return item;
}

export function updateOrderItem(itemId: string, updates: Partial<OrderItem>) {
  const index = staticOrderItems.findIndex(i => i.id === itemId);
  if (index !== -1) {
    staticOrderItems[index] = { ...staticOrderItems[index], ...updates };
    return staticOrderItems[index];
  }
  return null;
}

export function getOrderItemsByOrderId(orderId: string) {
  return staticOrderItems.filter(item => item.orderId === orderId);
}

// In-memory storage for payment methods (simulating database)
export let staticPaymentMethods: PaymentMethod[] = [
  {
    id: 'p1',
    userId: '1',
    type: PaymentMethodType.CARD,
    last4Digits: '1234',
    createdAt: new Date('2024-01-01'),
  },
  {
    id: 'p2',
    userId: '2',
    type: PaymentMethodType.UPI,
    last4Digits: '5678',
    createdAt: new Date('2024-01-02'),
  },
];
