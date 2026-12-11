"use client";

import { useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Navbar } from "@/components/Navbar";
import { UnauthorizedBanner } from "@/components/UnauthorizedBanner";
import { useAuth } from "@/contexts/AuthContext";
import { apiService } from "@/lib/api";
import { PaymentMethod } from "@/types";
import { canUpdatePaymentMethod } from "@/lib/rbac";

export default function PaymentsPage() {
  const { user } = useAuth();
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingMethodId, setEditingMethodId] = useState<string | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [formData, setFormData] = useState<Partial<PaymentMethod>>({});
  const [saving, setSaving] = useState(false);
  const [deletingMethodId, setDeletingMethodId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchPaymentMethods = async () => {
      setLoading(true);
      try {
        const methods = await apiService.getPaymentMethods();
        setPaymentMethods(methods);
      } catch (error) {
        console.error("Failed to fetch payment methods", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPaymentMethods();
  }, []);

  const handleEdit = (method: PaymentMethod) => {
    setEditingMethodId(method.id);
    setFormData({
      type: method.type,
      last4: method.last4 || method.last4Digits || "",
      isDefault: method.isDefault,
    });
    setError("");
  };

  const handleSave = async (methodId: string) => {
    setSaving(true);
    setError("");

    const method = paymentMethods.find(
      (paymentMethod) => paymentMethod.id === methodId,
    );
    if (!method) {
      setError("Payment method not found. Refresh and try again.");
      setSaving(false);
      return;
    }

    // Validate last4Digits - must be exactly 4 characters
    const last4 = formData.last4 || method.last4 || "";
    if (!last4 || last4.length !== 4) {
      setError("Last 4 digits must be exactly 4 characters.");
      setSaving(false);
      return;
    }

    // Validate type - must be a valid PaymentMethodType
    const type = formData.type || method.type;
    if (!type || !["CARD", "UPI", "NET_BANKING"].includes(type)) {
      setError("Please select a valid payment type.");
      setSaving(false);
      return;
    }

    try {
      const updated = await apiService.updatePaymentMethod(methodId, {
        ...formData,
        type: type as "CARD" | "UPI" | "NET_BANKING",
        last4: last4,
      });
      // Ensure all fields are preserved when updating state
      setPaymentMethods((prev) =>
        prev.map((m) => {
          if (m.id === methodId) {
            return {
              ...m,
              ...updated,
              // Ensure both last4 and last4Digits are set
              last4: updated.last4 || updated.last4Digits || last4,
              last4Digits: updated.last4Digits || updated.last4 || last4,
              type: updated.type || type,
              isDefault: updated.isDefault !== undefined ? updated.isDefault : m.isDefault,
            };
          }
          return m;
        })
      );
      setEditingMethodId(null);
      setFormData({});
    } catch (err: any) {
      const errorMessage = err?.response?.data?.message || 
                          err?.message || 
                          "Failed to update payment method. Please try again.";
      setError(errorMessage);
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditingMethodId(null);
    setIsAddingNew(false);
    setFormData({});
    setError("");
  };

  const handleAddNew = () => {
    setIsAddingNew(true);
    setEditingMethodId(null);
    setFormData({
      type: "CARD",
      last4: "",
      isDefault: false,
    });
    setError("");
  };

  const handleCreate = async () => {
    setSaving(true);
    setError("");

    // Validate last4Digits - must be exactly 4 characters
    const last4 = formData.last4 || "";
    if (!last4 || last4.length !== 4) {
      setError("Last 4 digits must be exactly 4 characters.");
      setSaving(false);
      return;
    }

    // Validate type - must be a valid PaymentMethodType
    const type = formData.type;
    if (!type || !["CARD", "UPI", "NET_BANKING"].includes(type)) {
      setError("Please select a valid payment type.");
      setSaving(false);
      return;
    }

    try {
      const newMethod = await apiService.createPaymentMethod({
        type: type as "CARD" | "UPI" | "NET_BANKING",
        last4: last4,
      });
      
      // Refresh the payment methods list to ensure we have the latest data
      const methods = await apiService.getPaymentMethods();
      setPaymentMethods(methods);
      
      setIsAddingNew(false);
      setFormData({});
    } catch (err: any) {
      console.error("Error in handleCreate:", err);
      const errorMessage = err?.response?.data?.message || 
                          err?.message || 
                          "Failed to create payment method. Please try again.";
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (methodId: string) => {
    if (!confirm("Are you sure you want to delete this payment method?")) {
      return;
    }

    setDeletingMethodId(methodId);
    setError("");

    try {
      await apiService.deletePaymentMethod(methodId);
      setPaymentMethods((prev) => prev.filter((m) => m.id !== methodId));
    } catch (err: any) {
      const errorMessage = err?.response?.data?.message || 
                          err?.message || 
                          "Failed to delete payment method. Please try again.";
      setError(errorMessage);
      console.error(err);
    } finally {
      setDeletingMethodId(null);
    }
  };

  if (!canUpdatePaymentMethod(user)) {
    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-gray-50">
          <Navbar />
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <UnauthorizedBanner message="Only Administrators can update payment methods." />
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  if (loading) {
    return (
      <ProtectedRoute allowedRoles={["ADMIN"]}>
        <div className="min-h-screen bg-gray-50">
          <Navbar />
          <div className="flex items-center justify-center h-96">
            <div className="flex flex-col items-center space-y-4">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              <div className="text-lg font-medium text-gray-600">Loading payment methods...</div>
            </div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute allowedRoles={["ADMIN"]}>
      <div className="min-h-screen bg-gray-50">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex justify-between items-center mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Payment Settings</h1>
            <button
              onClick={handleAddNew}
              disabled={isAddingNew || editingMethodId !== null}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg hover:from-blue-700 hover:to-purple-700 shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <span>Add New Payment Method</span>
            </button>
          </div>

          {error && (
            <div className="mb-6 rounded-md bg-red-50 p-4">
              <div className="text-sm text-red-800">{error}</div>
            </div>
          )}

          {paymentMethods.length === 0 ? (
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 p-12 text-center">
              <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              </div>
              <p className="text-gray-600 text-lg font-medium">No payment methods configured</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Add New Payment Method Form */}
              {isAddingNew && (
                <div className="bg-white rounded-xl shadow-lg border-2 border-blue-300 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center space-x-2">
                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                    </svg>
                    <span>Add New Payment Method</span>
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Payment Type
                      </label>
                      <select
                        value={formData.type || "CARD"}
                        onChange={(e) =>
                          setFormData({ ...formData, type: e.target.value as any })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 bg-white"
                      >
                        <option value="CARD" className="text-gray-900 bg-white">Card</option>
                        <option value="UPI" className="text-gray-900 bg-white">UPI</option>
                        <option value="NET_BANKING" className="text-gray-900 bg-white">Net Banking</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Last 4 Digits
                      </label>
                      <input
                        type="text"
                        value={formData.last4 || ""}
                        onChange={(e) => {
                          const value = e.target.value.replace(/\D/g, "").slice(0, 4);
                          setFormData({ ...formData, last4: value });
                        }}
                        maxLength={4}
                        pattern="[0-9]{4}"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 bg-white placeholder-gray-400"
                        placeholder="1234"
                      />
                      {formData.last4 && formData.last4.length !== 4 && (
                        <p className="mt-1 text-xs text-red-600">Must be exactly 4 digits</p>
                      )}
                    </div>
                    <div className="flex space-x-3">
                      <button
                        onClick={handleCreate}
                        disabled={saving || !formData.last4 || formData.last4.length !== 4}
                        className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg hover:from-blue-700 hover:to-purple-700 shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                      >
                        {saving ? (
                          <>
                            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            <span>Creating...</span>
                          </>
                        ) : (
                          <>
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            <span>Create</span>
                          </>
                        )}
                      </button>
                      <button
                        onClick={handleCancel}
                        disabled={saving}
                        className="px-5 py-2.5 text-sm font-semibold text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-300"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Existing Payment Methods */}
              {paymentMethods.map((method) => (
                <div
                  key={`${method.id}-${method.type}-${method.last4 || method.last4Digits || ''}`}
                  className="bg-white rounded-xl shadow-lg border border-gray-200 p-6 hover:shadow-xl hover:border-blue-300 transition-all duration-200"
                >
                  {editingMethodId === method.id ? (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Payment Type
                        </label>
                        <select
                          value={formData.type || method.type}
                          onChange={(e) =>
                            setFormData({ ...formData, type: e.target.value as any })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 bg-white"
                        >
                          <option value="CARD" className="text-gray-900 bg-white">Card</option>
                          <option value="UPI" className="text-gray-900 bg-white">UPI</option>
                          <option value="NET_BANKING" className="text-gray-900 bg-white">Net Banking</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Last 4 Digits
                        </label>
                        <input
                          type="text"
                          value={formData.last4 || method.last4 || method.last4Digits || ""}
                          onChange={(e) => {
                            // Only allow digits and limit to 4 characters
                            const value = e.target.value.replace(/\D/g, "").slice(0, 4);
                            setFormData({ ...formData, last4: value });
                          }}
                          maxLength={4}
                          pattern="[0-9]{4}"
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 text-gray-900 bg-white placeholder-gray-400"
                          placeholder="1234"
                        />
                        {formData.last4 && formData.last4.length !== 4 && (
                          <p className="mt-1 text-xs text-red-600">Must be exactly 4 digits</p>
                        )}
                      </div>
                      <div className="flex items-center">
                        <input
                          type="checkbox"
                          id={`default-${method.id}`}
                          checked={formData.isDefault ?? method.isDefault}
                          onChange={(e) =>
                            setFormData({ ...formData, isDefault: e.target.checked })
                          }
                          className="mr-2"
                        />
                        <label
                          htmlFor={`default-${method.id}`}
                          className="text-sm text-gray-700"
                        >
                          Set as default payment method
                        </label>
                      </div>
                      <div className="flex space-x-3">
                        <button
                          onClick={() => handleSave(method.id)}
                          disabled={saving}
                          className="px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg hover:from-blue-700 hover:to-purple-700 shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                        >
                          {saving ? (
                            <>
                              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                              <span>Saving...</span>
                            </>
                          ) : (
                            <>
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              <span>Save</span>
                            </>
                          )}
                        </button>
                        <button
                          onClick={handleCancel}
                          disabled={saving}
                          className="px-5 py-2.5 text-sm font-semibold text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-between items-start">
                      <div className="flex items-start space-x-4">
                        <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-md">
                          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                          </svg>
                        </div>
                        <div>
                          <div className="flex items-center space-x-3 mb-1">
                            <h3 className="text-lg font-bold text-gray-900 !text-gray-900">
                              {method.type === "CARD" ? "Card" : 
                               method.type === "UPI" ? "UPI" : 
                               method.type === "NET_BANKING" ? "Net Banking" : 
                               method.type || "Unknown"}
                            </h3>
                            {method.isDefault && (
                              <span className="px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-100 rounded-full border border-blue-200">
                                Default
                              </span>
                            )}
                          </div>
                          {(method.last4 || method.last4Digits) && (
                            <p className="text-sm text-gray-600 mt-1 flex items-center space-x-2">
                              <span className="font-mono text-gray-900 !text-gray-900">**** {method.last4 || method.last4Digits}</span>
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => handleEdit(method)}
                          disabled={isAddingNew || editingMethodId !== null}
                          className="px-5 py-2.5 text-sm font-semibold text-blue-600 hover:text-blue-700 border-2 border-blue-600 rounded-lg hover:bg-blue-50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          <span>Edit</span>
                        </button>
                        <button
                          onClick={() => handleDelete(method.id)}
                          disabled={deletingMethodId === method.id || isAddingNew || editingMethodId !== null}
                          className="px-5 py-2.5 text-sm font-semibold text-red-600 hover:text-red-700 border-2 border-red-600 rounded-lg hover:bg-red-50 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                        >
                          {deletingMethodId === method.id ? (
                            <>
                              <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                              </svg>
                              <span>Deleting...</span>
                            </>
                          ) : (
                            <>
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                              <span>Delete</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}
