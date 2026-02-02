"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Navbar } from "@/components/Navbar";
import { UnauthorizedBanner } from "@/components/UnauthorizedBanner";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { apiService } from "@/lib/api";
import { PaymentMethod } from "@/types";
import { canPlaceOrder } from "@/lib/rbac";

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items, totalPrice, clearCart } = useCart();
  const router = useRouter();
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Redirect if user cannot place orders
    if (user && !canPlaceOrder(user)) {
      router.push("/cart");
      return;
    }

    const fetchPaymentMethods = async () => {
      try {
        const methods = await apiService.getPaymentMethods();
        setPaymentMethods(methods);
        const defaultMethod = methods.find((m) => m.isDefault);
        if (defaultMethod) {
          setSelectedPaymentMethod(defaultMethod.id);
        } else if (methods.length > 0) {
          setSelectedPaymentMethod(methods[0].id);
        }
      } catch (error) {
        console.error("Failed to fetch payment methods", error);
      }
    };

    fetchPaymentMethods();
  }, [user, router]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedPaymentMethod) {
      setError("Please select a payment method");
      return;
    }

    if (items.length === 0) {
      setError("Your cart is empty");
      return;
    }

    setLoading(true);
    setError("");

    try {
      // Group items by restaurant
      const restaurantGroups = items.reduce((acc, item) => {
        if (!acc[item.restaurantId]) {
          acc[item.restaurantId] = [];
        }
        acc[item.restaurantId].push({
          menuItemId: item.menuItem.id,
          quantity: item.quantity,
        });
        return acc;
      }, {} as Record<string, Array<{ menuItemId: string; quantity: number }>>);

      // Place order for each restaurant
      const orderPromises = Object.entries(restaurantGroups).map(([restaurantId, orderItems]) =>
        apiService.placeOrder({
          restaurantId,
          items: orderItems,
          paymentMethod: selectedPaymentMethod,
        })
      );

      await Promise.all(orderPromises);
      clearCart();
      router.push("/orders?success=true");
    } catch (err: any) {
      console.error("Error placing order:", err);
      const errorMessage = err?.response?.data?.message || 
                          err?.message || 
                          "Failed to place order. Please try again.";
      setError(errorMessage);
      
      // If it's a 404, suggest checking if backend is running
      if (err?.response?.status === 404) {
        setError("Order endpoint not found. Please ensure the backend server is running and restarted after recent changes.");
      }
    } finally {
      setLoading(false);
    }
  };

  if (user && !canPlaceOrder(user)) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-gray-50">
          <Navbar />
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <UnauthorizedBanner message="Members cannot place orders. This feature is only available for Administrators and Managers." />
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (items.length === 0) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-gray-50">
          <Navbar />
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-8">Checkout</h1>
            <div className="bg-white rounded-lg shadow p-12 text-center">
              <p className="text-gray-500 text-lg">Your cart is empty</p>
              <button
                onClick={() => router.push("/restaurants")}
                className="mt-4 px-6 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition-colors"
              >
                Browse Restaurants
              </button>
            </div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute allowedRoles={["ADMIN", "MANAGER"]}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">Checkout</h1>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center space-x-2">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                  <span>Order Summary</span>
                </h2>
                <div className="space-y-4">
                  {items.map((item) => (
                    <div key={item.menuItem.id} className="flex justify-between items-start p-4 bg-gray-50 rounded-lg border border-gray-200">
                      <div className="flex-1">
                        <div className="font-semibold text-gray-900 mb-1">{item.menuItem.name}</div>
                        <div className="text-sm text-gray-600 mb-2 flex items-center space-x-2">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                          </svg>
                          <span>{item.restaurantName}</span>
                        </div>
                        <div className="text-sm text-gray-600">Quantity: {item.quantity}</div>
                      </div>
                      <div className="text-right ml-4">
                        <div className="font-bold text-gray-900 text-lg">
                          ${(item.menuItem.price * item.quantity).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="mt-6 pt-6 border-t border-gray-200 bg-gradient-to-r from-gray-50 to-blue-50 rounded-lg p-4">
                  <div className="flex justify-between items-center">
                    <span className="text-lg font-semibold text-gray-700">Total</span>
                    <span className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                      ${totalPrice.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-1">
              <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-6">
                <h2 className="text-xl font-semibold text-gray-900 mb-6 flex items-center space-x-2">
                  <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                  </svg>
                  <span>Payment Method</span>
                </h2>
                <form onSubmit={handlePlaceOrder}>
                  <div className="space-y-3 mb-6">
                    {paymentMethods.length === 0 ? (
                      <p className="text-sm text-gray-500">No payment methods available</p>
                    ) : (
                      paymentMethods.map((method) => (
                        <label
                          key={method.id}
                          className={`flex items-center p-4 border-2 rounded-lg cursor-pointer transition-all duration-200 ${
                            selectedPaymentMethod === method.id
                              ? "border-blue-500 bg-blue-50 shadow-md"
                              : "border-gray-200 hover:bg-gray-50 hover:border-gray-300"
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            value={method.id}
                            checked={selectedPaymentMethod === method.id}
                            onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                            className="mr-3 w-5 h-5 text-blue-600"
                          />
                          <div className="flex-1">
                            <div className="font-semibold text-gray-900 flex items-center space-x-2">
                              <span>
                                {method.type === "CARD" ? "Card" : 
                                 method.type === "UPI" ? "UPI" : 
                                 method.type === "NET_BANKING" ? "Net Banking" : 
                                 method.type || "Unknown"}
                              </span>
                              {method.isDefault && (
                                <span className="px-2 py-0.5 text-xs font-medium bg-blue-100 text-blue-700 rounded-full">Default</span>
                              )}
                            </div>
                            {method.last4 && (
                              <div className="text-sm text-gray-600 mt-1">**** {method.last4}</div>
                            )}
                          </div>
                        </label>
                      ))
                    )}
                  </div>

                  {error && (
                    <div className="mb-4 rounded-md bg-red-50 p-4">
                      <div className="text-sm text-red-800">{error}</div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading || !selectedPaymentMethod || paymentMethods.length === 0}
                    className="w-full px-6 py-3.5 text-base font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg hover:from-blue-700 hover:to-purple-700 shadow-lg hover:shadow-xl transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                  >
                    {loading ? (
                      <>
                        <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span>Placing Order...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Place Order</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}
