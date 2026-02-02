import axios from "axios";
import { API_BASE_URL } from "./constants";
import { Restaurant, Order, PaymentMethod, DashboardStats, User, MenuItem } from "@/types";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true, // Include cookies in all requests
});

// Note: Authentication is handled via HTTP-only cookies set by the backend
// Cookies are automatically sent with requests when withCredentials is true
// No need to manually add Authorization header - backend reads from cookies

// API service functions - calls to backend endpoints
export const apiService = {
  // Auth
  login: async (email: string, password: string): Promise<{ accessToken: string; refreshToken: string; user: User }> => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include", // Include cookies
        body: JSON.stringify({ email, password }),
      });

      if (response.ok) {
        const data = await response.json();
        return data;
      }

      const errorData = await response.json().catch(() => ({ message: "Login failed" }));
      throw new Error(errorData.message || "Invalid credentials");
    } catch (error: any) {
      // If it's already an Error with message, rethrow it
      if (error.message) {
        throw error;
      }
      // Network or other errors
      throw new Error("Network error. Please check if the backend is running.");
    }
  },

  // Restaurants
  getRestaurants: async (): Promise<Restaurant[]> => {
    try {
      const response = await api.get("/restaurants");
      // Handle wrapped response from TransformInterceptor: { data: [...], timestamp: ... }
      const data = response.data?.data || response.data;
      const restaurantsArray = Array.isArray(data) ? data : [];
      // Backend returns restaurants without menu items
      // Initialize with empty menu arrays
      const restaurants: Restaurant[] = restaurantsArray.map((r: any) => ({
        ...r,
        menu: r.menu || [],
      }));
      return restaurants;
    } catch (error) {
      // Mock data fallback
      return [
        {
          id: "1",
          name: "Taj Mahal Restaurant",
          country: "INDIA",
          menu: [
            {
              id: "1",
              name: "Butter Chicken",
              description: "Creamy tomato-based curry",
              price: 450,
              restaurantId: "1",
            },
            {
              id: "2",
              name: "Biryani",
              description: "Fragrant basmati rice with spices",
              price: 350,
              restaurantId: "1",
            },
          ],
        },
        {
          id: "2",
          name: "New York Pizza",
          country: "AMERICA",
          menu: [
            {
              id: "3",
              name: "Margherita Pizza",
              description: "Classic tomato and mozzarella",
              price: 12.99,
              restaurantId: "2",
            },
            {
              id: "4",
              name: "Pepperoni Pizza",
              description: "Pepperoni and cheese",
              price: 14.99,
              restaurantId: "2",
            },
          ],
        },
      ];
    }
  },

  // Menu Items
  getMenuItems: async (restaurantId: string): Promise<MenuItem[]> => {
    try {
      const response = await api.get(`/restaurants/${restaurantId}/menu`);
      // Handle wrapped response from TransformInterceptor
      const data = response.data?.data || response.data;
      return Array.isArray(data) ? data : [];
    } catch (error) {
      return [];
    }
  },

  // Orders
  getOrders: async (): Promise<Order[]> => {
    try {
      const response = await api.get("/orders");
      // Handle wrapped response from TransformInterceptor: { data: [...], timestamp: ... }
      const data = response.data?.data || response.data;
      const orders = Array.isArray(data) ? data : [];
      
      // Transform backend order structure to frontend format
      return orders.map((order: any) => {
        // Extract user name - backend returns user object with name property
        const userName = order.user?.name || 
                        (order.user && typeof order.user === 'object' && order.user.name) ||
                        order.userName || 
                        "Unknown";
        
        return {
          id: order.id,
          userId: order.userId,
          userName: userName,
        restaurantId: order.restaurantId,
        restaurantName: order.restaurant?.name || order.restaurantName || "Unknown",
        items: (order.orderItems || order.items || []).map((item: any) => ({
          menuItemId: item.menuItemId,
          menuItemName: item.menuItem?.name || item.menuItemName || "Unknown",
          quantity: item.quantity,
          price: item.menuItem?.price || item.price || 0,
        })),
        total: order.totalAmount || order.total || 0,
        status: order.status === "PAID" ? "CONFIRMED" : 
                order.status === "CREATED" ? "PENDING" : 
                order.status || "PENDING",
        paymentMethod: order.paymentMethod || "N/A",
        country: order.country,
        createdAt: order.createdAt || new Date().toISOString(),
        };
      });
    } catch (error) {
      return [];
    }
  },

  placeOrder: async (orderData: {
    restaurantId: string;
    items: Array<{ menuItemId: string; quantity: number }>;
    paymentMethod: string;
  }): Promise<Order> => {
    try {
      console.log("Placing order with data:", orderData);
      
      // Backend requires multi-step process:
      // 1. Create order with restaurantId
      console.log("Step 1: Creating order for restaurant:", orderData.restaurantId);
      const createOrderResponse = await api.post("/orders", {
        restaurantId: orderData.restaurantId,
      });
      
      console.log("Order creation response:", createOrderResponse.data);
      
      // Handle wrapped response from TransformInterceptor: { data: {...}, timestamp: ... }
      const createOrderData = createOrderResponse.data?.data || createOrderResponse.data;
      const orderId = createOrderData?.id;
      
      if (!orderId) {
        console.error("Order creation failed - no ID in response:", createOrderData);
        throw new Error("Failed to create order: Order ID not found in response");
      }

      console.log("Step 2: Adding items to order:", orderId);
      // 2. Add items to the order
      for (const item of orderData.items) {
        console.log("Adding item:", item);
        await api.post(`/orders/${orderId}/items`, {
          menuItemId: item.menuItemId,
          quantity: item.quantity,
        });
      }

      console.log("Step 3: Checking out order:", orderId);
      // 3. Checkout the order (payment method is handled by backend based on user)
      // Note: Backend doesn't accept payment method in checkout, it uses user's default
      const checkoutResponse = await api.post(`/orders/${orderId}/checkout`);
      
      console.log("Checkout response:", checkoutResponse.data);
      
      // Handle wrapped response from TransformInterceptor
      const checkoutData = checkoutResponse.data?.data || checkoutResponse.data;
      return checkoutData;
    } catch (error: any) {
      console.error("Error placing order:", error);
      // Provide more detailed error information
      if (error.response) {
        console.error("Response status:", error.response.status);
        console.error("Response data:", error.response.data);
        console.error("Response headers:", error.response.headers);
        throw new Error(error.response.data?.message || `Server error: ${error.response.status} - ${error.response.statusText}`);
      } else if (error.request) {
        console.error("Request made but no response:", error.request);
        throw new Error("No response from server. Please check if the backend is running at " + API_BASE_URL);
      } else {
        throw error;
      }
    }
  },

  cancelOrder: async (orderId: string): Promise<void> => {
    try {
      // Backend uses POST /orders/:id/cancel, not DELETE
      // Send empty body to avoid validation issues
      await api.post(`/orders/${orderId}/cancel`, {});
    } catch (error) {
      throw error;
    }
  },

  // Payment Methods
  getPaymentMethods: async (): Promise<PaymentMethod[]> => {
    try {
      const response = await api.get("/payments/methods");
      // Handle wrapped response from TransformInterceptor: { data: [...], timestamp: ... }
      const data = response.data?.data || response.data;
      
      // Backend now returns an array of payment methods
      if (!data || !Array.isArray(data)) {
        return [];
      }
      
      // Map backend response array to frontend PaymentMethod format
      return data.map((item: any) => ({
        id: item.id,
        type: (item.type || "CARD") as "CARD" | "UPI" | "NET_BANKING",
        last4: item.last4Digits || item.last4,
        last4Digits: item.last4Digits || item.last4,
        isDefault: item.isDefault !== undefined ? item.isDefault : false,
        userId: item.userId,
        createdAt: item.createdAt,
      }));
    } catch (error) {
      // Fallback: try legacy endpoint
      try {
        const response = await api.get("/payments/method");
        const data = response.data?.data || response.data;
        if (data) {
          return [{
            id: data.id || "1",
            type: (data.type || "CARD") as "CARD" | "UPI" | "NET_BANKING",
            last4: data.last4Digits || data.last4,
            last4Digits: data.last4Digits || data.last4,
            isDefault: data.isDefault !== undefined ? data.isDefault : true,
            userId: data.userId,
            createdAt: data.createdAt,
          }];
        }
      } catch {
        // Return empty array if both endpoints fail
      }
      return [];
    }
  },

  createPaymentMethod: async (
    paymentMethod: { type: "CARD" | "UPI" | "NET_BANKING"; last4: string }
  ): Promise<PaymentMethod> => {
    try {
      const type = paymentMethod.type;
      const last4Digits = paymentMethod.last4 || "";
      
      // Validate required fields
      if (!type || !["CARD", "UPI", "NET_BANKING"].includes(type)) {
        throw new Error("Invalid payment method type. Must be CARD, UPI, or NET_BANKING.");
      }
      
      if (!last4Digits || last4Digits.length !== 4) {
        throw new Error("Last 4 digits must be exactly 4 characters.");
      }

      const createDto: { type: "CARD" | "UPI" | "NET_BANKING"; last4Digits: string } = {
        type: type as "CARD" | "UPI" | "NET_BANKING",
        last4Digits: last4Digits,
      };
      
      console.log("Creating payment method with:", createDto);
      const response = await api.post("/payments/method", createDto);
      console.log("Payment method created, response:", response.data);
      
      // Map backend response to frontend PaymentMethod format
      // Handle both wrapped and unwrapped responses
      const responseData = response.data?.data || response.data;
      
      if (!responseData || !responseData.id) {
        console.error("Invalid response format:", response.data);
        throw new Error("Invalid response from server");
      }
      
      const last4Value = responseData.last4Digits || responseData.last4 || last4Digits;
      const createdMethod: PaymentMethod = {
        id: responseData.id,
        userId: responseData.userId,
        type: (responseData.type || type) as "CARD" | "UPI" | "NET_BANKING",
        last4: last4Value,
        last4Digits: responseData.last4Digits || last4Value,
        isDefault: responseData.isDefault !== undefined ? responseData.isDefault : false,
        createdAt: responseData.createdAt || new Date().toISOString(),
      };
      
      console.log("Mapped payment method:", createdMethod);
      return createdMethod;
    } catch (error: any) {
      console.error("Error creating payment method:", error);
      // Provide more detailed error information
      if (error.response) {
        console.error("Response status:", error.response.status);
        console.error("Response data:", error.response.data);
        throw new Error(error.response.data?.message || `Server error: ${error.response.status}`);
      } else if (error.request) {
        console.error("Request made but no response:", error.request);
        throw new Error("No response from server. Please check if the backend is running.");
      } else {
        throw error;
      }
    }
  },

  updatePaymentMethod: async (
    methodId: string,
    updates: Partial<PaymentMethod>
  ): Promise<PaymentMethod> => {
    try {
      // Backend expects PaymentMethodType enum (CARD, UPI, NET_BANKING) and last4Digits (exactly 4 chars)
      // Map frontend last4 to backend last4Digits
      const type = updates.type;
      const last4Digits = updates.last4 || updates.last4Digits || "";
      
      // Validate required fields
      if (!type || !["CARD", "UPI", "NET_BANKING"].includes(type)) {
        throw new Error("Invalid payment method type. Must be CARD, UPI, or NET_BANKING.");
      }
      
      if (!last4Digits || last4Digits.length !== 4) {
        throw new Error("Last 4 digits must be exactly 4 characters.");
      }

      const updateDto: { type: "CARD" | "UPI" | "NET_BANKING"; last4Digits: string } = {
        type: type as "CARD" | "UPI" | "NET_BANKING",
        last4Digits: last4Digits,
      };
      
      const response = await api.put(`/payments/method/${methodId}`, updateDto);
      
      // Map backend response to frontend PaymentMethod format
      const responseData = response.data?.data || response.data;
      // Backend returns PaymentMethod with last4Digits field
      const last4Value = responseData.last4Digits || responseData.last4 || "";
      return {
        id: responseData.id || methodId,
        userId: responseData.userId,
        type: responseData.type || updates.type,
        last4: last4Value,
        last4Digits: responseData.last4Digits || last4Value,
        isDefault: responseData.isDefault !== undefined ? responseData.isDefault : false,
        createdAt: responseData.createdAt || new Date().toISOString(),
      };
    } catch (error) {
      throw error;
    }
  },

  deletePaymentMethod: async (methodId: string): Promise<void> => {
    try {
      await api.delete(`/payments/method/${methodId}`);
    } catch (error) {
      throw error;
    }
  },

  // Dashboard Stats
  // Note: Backend doesn't have a dashboard endpoint, so we calculate from orders and restaurants
  getDashboardStats: async (): Promise<DashboardStats> => {
    try {
      // Fetch orders and restaurants to calculate stats (use api directly to avoid circular reference)
      const [ordersResponse, restaurantsResponse] = await Promise.all([
        api.get("/orders").catch(() => ({ data: [] })),
        api.get("/restaurants").catch(() => ({ data: [] })),
      ]);

      // Handle wrapped response from TransformInterceptor
      const ordersData = ordersResponse.data?.data || ordersResponse.data;
      const restaurantsData = restaurantsResponse.data?.data || restaurantsResponse.data;
      const orders: Order[] = Array.isArray(ordersData) ? ordersData : [];
      const restaurants: Restaurant[] = Array.isArray(restaurantsData) ? restaurantsData : [];

      const totalRevenue = orders
        .filter((o) => o.status === "COMPLETED" || o.status === "CONFIRMED")
        .reduce((sum, o) => sum + (o.total || 0), 0);

      const pendingOrders = orders.filter((o) => o.status === "PENDING").length;

      return {
        totalRestaurants: restaurants.length,
        totalOrders: orders.length,
        totalRevenue,
        pendingOrders,
      };
    } catch (error) {
      return {
        totalRestaurants: 0,
        totalOrders: 0,
        totalRevenue: 0,
        pendingOrders: 0,
      };
    }
  },
};
