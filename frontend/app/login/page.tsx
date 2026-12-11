"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { USER_CREDENTIALS } from "@/lib/constants";
import { getRoleDisplayName } from "@/lib/rbac";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { login } = useAuth();
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please enter both email and password");
      return;
    }

    setLoading(true);
    setError("");

    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Login failed. Please check your credentials.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCardClick = (credentialEmail: string, credentialPassword: string) => {
    setEmail(credentialEmail);
    setPassword(credentialPassword);
    setError("");
  };

  // Group credentials by role
  const credentialsByRole = USER_CREDENTIALS.reduce((acc, cred) => {
    const role = cred.user.role;
    if (!acc[role]) {
      acc[role] = [];
    }
    acc[role].push(cred);
    return acc;
  }, {} as Record<string, typeof USER_CREDENTIALS>);

  const roleColors: Record<string, { bg: string; border: string; text: string; badge: string }> = {
    ADMIN: {
      bg: "bg-purple-50",
      border: "border-purple-200",
      text: "text-purple-900",
      badge: "bg-purple-100 text-purple-800",
    },
    MANAGER: {
      bg: "bg-blue-50",
      border: "border-blue-200",
      text: "text-blue-900",
      badge: "bg-blue-100 text-blue-800",
    },
    MEMBER: {
      bg: "bg-green-50",
      border: "border-green-200",
      text: "text-green-900",
      badge: "bg-green-100 text-green-800",
    },
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full space-y-8">
        {/* Login Form Card */}
        <div className="bg-white rounded-2xl shadow-xl p-8 sm:p-10">
          <div className="text-center mb-8">
            <h2 className="text-4xl font-bold text-gray-900 mb-2">
              Welcome Back
            </h2>
            <p className="text-gray-600">
              Sign in to your Restaurant App account
            </p>
          </div>

          <form className="space-y-6" onSubmit={handleLogin}>
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-2">
                Email Address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="appearance-none relative block w-full px-4 py-3 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm transition-all"
                placeholder="Enter your email"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-semibold text-gray-700 mb-2">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="appearance-none relative block w-full px-4 py-3 border border-gray-300 placeholder-gray-500 text-gray-900 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:z-10 sm:text-sm transition-all"
                placeholder="Enter your password"
              />
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-4">
                <div className="flex">
                  <div className="flex-shrink-0">
                    <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="ml-3">
                    <p className="text-sm font-medium text-red-800">{error}</p>
                  </div>
                </div>
              </div>
            )}

            <div>
              <button
                type="submit"
                disabled={loading || !email || !password}
                className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-semibold rounded-lg text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md hover:shadow-lg"
              >
                {loading ? (
                  <span className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Signing in...
                  </span>
                ) : (
                  "Sign in"
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Credential Cards */}
        <div className="space-y-6">
          <div className="text-center">
            <h3 className="text-lg font-semibold text-gray-700 mb-1">
              Test Credentials
            </h3>
            <p className="text-sm text-gray-500">
              Click on any card below to autofill the login form
            </p>
          </div>

          {Object.entries(credentialsByRole).map(([role, credentials]) => (
            <div key={role} className="space-y-3">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">
                  {getRoleDisplayName(role)} Users
                </h4>
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${roleColors[role].badge}`}>
                  {credentials.length} {credentials.length === 1 ? "user" : "users"}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {credentials.map((cred) => (
                  <button
                    key={cred.user.id}
                    type="button"
                    onClick={() => handleCardClick(cred.email, cred.password)}
                    className={`text-left p-4 rounded-xl border-2 ${roleColors[role].bg} ${roleColors[role].border} hover:shadow-lg transition-all duration-200 transform hover:-translate-y-1 cursor-pointer group`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h5 className={`font-semibold ${roleColors[role].text} mb-1 group-hover:underline`}>
                          {cred.user.name}
                        </h5>
                        <p className="text-xs text-gray-600 mb-2">{cred.user.country}</p>
                      </div>
                      <span className={`px-2 py-1 rounded text-xs font-medium ${roleColors[role].badge}`}>
                        {getRoleDisplayName(role)}
                      </span>
                    </div>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                        <span className="text-gray-600 font-mono break-all">{cred.email}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                        <span className="text-gray-600 font-mono">••••••••••••</span>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <p className="text-xs text-gray-500 italic">Click to autofill</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Role Information */}
        <div className="bg-white rounded-xl shadow-md p-6">
          <h4 className="text-sm font-semibold text-gray-700 mb-3">Role Permissions</h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-gray-600">
            <div>
              <p className="font-semibold text-purple-700 mb-1">Admin</p>
              <p>Full access to all features and countries</p>
            </div>
            <div>
              <p className="font-semibold text-blue-700 mb-1">Manager</p>
              <p>Can place/cancel orders, country-specific data</p>
            </div>
            <div>
              <p className="font-semibold text-green-700 mb-1">Member</p>
              <p>Can view and add to cart, own orders only</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
