"use client";

import { useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { apiService } from "@/lib/api";
import { Restaurant } from "@/types";
import { filterByCountry } from "@/lib/rbac";

export default function RestaurantsPage() {
  const { user } = useAuth();
  const { addItem, items, updateQuantity } = useCart();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedRestaurant, setExpandedRestaurant] = useState<string | null>(null);
  const [loadingMenus, setLoadingMenus] = useState<Set<string>>(new Set());

  useEffect(() => {
    const fetchRestaurants = async () => {
      setLoading(true);
      try {
        const data = await apiService.getRestaurants();
        const filtered = user ? filterByCountry(user, data) : [];
        setRestaurants(filtered);
      } catch (error) {
        console.error("Failed to fetch restaurants", error);
      } finally {
        setLoading(false);
      }
    };

    fetchRestaurants();
  }, [user]);

  useEffect(() => {
    const fetchMenuForRestaurant = async (restaurantId: string) => {
      // Check if menu is already loaded
      const restaurant = restaurants.find((r) => r.id === restaurantId);
      if (restaurant && restaurant.menu.length > 0) {
        return; // Menu already loaded
      }

      setLoadingMenus((prev) => new Set(prev).add(restaurantId));
      try {
        const menuItems = await apiService.getMenuItems(restaurantId);
        setRestaurants((prev) =>
          prev.map((r) => (r.id === restaurantId ? { ...r, menu: menuItems } : r))
        );
      } catch (error) {
        console.error(`Failed to fetch menu for restaurant ${restaurantId}`, error);
      } finally {
        setLoadingMenus((prev) => {
          const next = new Set(prev);
          next.delete(restaurantId);
          return next;
        });
      }
    };

    if (expandedRestaurant) {
      fetchMenuForRestaurant(expandedRestaurant);
    }
  }, [expandedRestaurant, restaurants]);

  const handleAddToCart = (menuItem: Restaurant["menu"][0], restaurant: Restaurant) => {
    addItem(menuItem, restaurant.id, restaurant.name);
  };

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-gray-50">
          <Navbar />
          <div className="flex items-center justify-center h-96">
            <div className="flex flex-col items-center space-y-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              <div className="text-lg font-medium text-gray-600">Loading restaurants...</div>
            </div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-8">Restaurants</h1>

          {restaurants.length === 0 ? (
            <div className="bg-white rounded-lg shadow p-12 text-center">
              <p className="text-gray-500 text-lg">
                {user?.role === "ADMIN"
                  ? "No restaurants available"
                  : `No restaurants available in ${user?.country}`}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {restaurants.map((restaurant) => (
                <div key={restaurant.id} className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden hover:shadow-xl transition-all duration-300">
                  <div className="p-6">
                    <div className="flex justify-between items-start">
                      <div className="flex items-start space-x-4">
                        <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center shadow-md flex-shrink-0">
                          <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                          </svg>
                        </div>
                        <div>
                          <h2 className="text-2xl font-bold text-gray-900 mb-1">
                            {restaurant.name}
                          </h2>
                          <div className="flex items-center space-x-2 text-sm text-gray-500">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>{restaurant.country}</span>
                          </div>
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          setExpandedRestaurant(
                            expandedRestaurant === restaurant.id ? null : restaurant.id
                          )
                        }
                        className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg hover:from-blue-700 hover:to-purple-700 shadow-md hover:shadow-lg transition-all duration-200 flex items-center space-x-2"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={expandedRestaurant === restaurant.id ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"} />
                        </svg>
                        <span>{expandedRestaurant === restaurant.id ? "Hide Menu" : "View Menu"}</span>
                      </button>
                    </div>

                    {expandedRestaurant === restaurant.id && (
                      <div className="mt-6 border-t border-gray-200 pt-6">
                        <h3 className="text-lg font-semibold text-gray-900 mb-6 flex items-center space-x-2">
                          <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                          </svg>
                          <span>Menu</span>
                        </h3>
                        {loadingMenus.has(restaurant.id) ? (
                          <div className="flex items-center justify-center py-12">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                            <span className="ml-3 text-gray-600">Loading menu...</span>
                          </div>
                        ) : restaurant.menu.length === 0 ? (
                          <div className="text-center py-12 bg-gray-50 rounded-lg">
                            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                            <p className="mt-4 text-gray-500">No menu items available</p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {restaurant.menu.map((item) => (
                              <div
                                key={item.id}
                                className="border border-gray-200 rounded-xl p-5 hover:shadow-lg hover:border-blue-300 transition-all duration-200 bg-gradient-to-br from-white to-gray-50 transform hover:-translate-y-1"
                              >
                                <h4 className="font-semibold text-gray-900 text-lg mb-2">{item.name}</h4>
                                <p className="text-sm text-gray-600 mb-4 line-clamp-2">{item.description}</p>
                                <div className="flex justify-between items-center pt-4 border-t border-gray-200">
                                  <span className="text-xl font-bold text-gray-900">
                                    ${item.price.toFixed(2)}
                                  </span>
                                  {(() => {
                                    const cartItem = items.find((cartItem) => cartItem.menuItem.id === item.id);
                                    const quantity = cartItem?.quantity || 0;
                                    
                                    if (quantity > 0) {
                                      return (
                                        <div className="flex items-center space-x-3 bg-blue-50 rounded-lg px-3 py-2">
                                          <button
                                            onClick={() => updateQuantity(item.id, quantity - 1)}
                                            className="w-8 h-8 flex items-center justify-center bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-gray-700 font-semibold shadow-sm"
                                          >
                                            −
                                          </button>
                                          <span className="w-12 text-center font-bold text-gray-900">
                                            {quantity}
                                          </span>
                                          <button
                                            onClick={() => updateQuantity(item.id, quantity + 1)}
                                            className="w-8 h-8 flex items-center justify-center bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-gray-700 font-semibold shadow-sm"
                                          >
                                            +
                                          </button>
                                        </div>
                                      );
                                    }
                                    
                                    return (
                                      <button
                                        onClick={() => handleAddToCart(item, restaurant)}
                                        className="px-4 py-2 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg hover:from-blue-700 hover:to-purple-700 shadow-md hover:shadow-lg transition-all duration-200 flex items-center space-x-2"
                                      >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                                        </svg>
                                        <span>Add to Cart</span>
                                      </button>
                                    );
                                  })()}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}
