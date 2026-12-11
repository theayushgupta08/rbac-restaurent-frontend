# Restaurant RBAC Frontend Application

A production-grade Next.js 14 frontend application with comprehensive Role-Based Access Control (RBAC) for a restaurant management system.

## 🧱 Tech Stack

- **Framework:** Next.js 14 (App Router)
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **State Management:** React Context + Hooks
- **API Communication:** Axios
- **Authentication:** JWT (stored in localStorage for mock purposes)

## 🧑‍💼 User Roles & Permissions

### Seed Users

| Name | Role | Country | Access Level |
|------|------|---------|--------------|
| Nick Fury | ADMIN | INDIA | Global access to all features and countries |
| Captain Marvel | MANAGER | INDIA | Country-specific data, can place/cancel orders |
| Captain America | MANAGER | AMERICA | Country-specific data, can place/cancel orders |
| Thanos | MEMBER | INDIA | View only, own orders, cannot place/cancel |
| Thor | MEMBER | INDIA | View only, own orders, cannot place/cancel |
| Travis | MEMBER | AMERICA | View only, own orders, cannot place/cancel |

### Role-Based Access Matrix

| Feature | ADMIN | MANAGER | MEMBER |
|---------|-------|---------|--------|
| View restaurants & menu | ✅ | ✅ | ✅ |
| Create order (add items) | ✅ | ✅ | ✅ |
| Place order (checkout & pay) | ✅ | ✅ | ❌ |
| Cancel order | ✅ | ✅ | ❌ |
| Update payment method | ✅ | ❌ | ❌ |

### Country-Level Data Restriction

- **ADMIN:** Can see all restaurants, orders, and users from all countries
- **MANAGER & MEMBER:** Can ONLY see restaurants, orders, and users from their own country
- Frontend automatically filters API results based on user role and country

## 📄 Pages & Routes

### 1. `/login` - Authentication
- Mock login dropdown to select from seeded users
- Stores JWT token and user context in localStorage
- Redirects to dashboard on successful login

### 2. `/dashboard` - Role-Based Dashboard
- **ADMIN:** Global statistics (total restaurants, orders, revenue, pending orders)
- **MANAGER:** Country-level statistics (restaurants in country, country orders, pending orders)
- **MEMBER:** Personal order summary (total orders, pending, completed)
- Shows recent orders filtered by role

### 3. `/restaurants` - Restaurant Listing
- Lists restaurants filtered by country (unless ADMIN)
- Expandable menu view for each restaurant
- Add items to cart functionality (all roles)
- Country badge displayed for each restaurant

### 4. `/cart` - Shopping Cart
- View all added food items with quantities
- Modify item quantities
- Remove items from cart
- **Checkout button:**
  - ✅ Visible and enabled for ADMIN & MANAGER
  - ❌ Hidden for MEMBER (shows message instead)

### 5. `/checkout` - Order Placement
- Payment method selection
- Order summary with itemized list
- Place order action
- **Access Control:**
  - ✅ ADMIN & MANAGER can access
  - ❌ MEMBER redirected to cart with unauthorized message

### 6. `/orders` - Order Management
- Lists orders based on role:
  - **ADMIN:** All orders from all countries
  - **MANAGER:** Orders from their country only
  - **MEMBER:** Own orders only
- Order details (restaurant, items, total, status, date)
- **Cancel order button:**
  - ✅ Visible for ADMIN & MANAGER (for pending/confirmed orders)
  - ❌ Hidden for MEMBER

### 7. `/payments` - Payment Settings
- View and edit payment methods
- Set default payment method
- **Access Control:**
  - ✅ ADMIN only
  - ❌ Others redirected with "Unauthorized" message

### 8. `/unauthorized` - Unauthorized Access
- Displays unauthorized access message
- Link back to dashboard

## 🏗️ Architecture

### Contexts

#### `AuthContext`
- Manages user authentication state
- Handles login/logout
- Stores user, role, and country information
- Provides `useAuth()` hook

#### `CartContext`
- Manages shopping cart state
- Handles add/remove/update cart items
- Calculates totals
- Provides `useCart()` hook

### Components

#### `ProtectedRoute`
- Route guard component
- Checks authentication status
- Validates role permissions
- Redirects unauthorized users

#### `Navbar`
- Dynamic navigation based on user role
- Shows user info (name, role, country)
- Displays cart item count
- Logout functionality

#### `UnauthorizedBanner`
- Reusable component for unauthorized access messages
- Consistent error UI

### Utilities

#### `lib/rbac.ts`
- `hasRole()` - Check if user has required role
- `canAccessCountry()` - Check country access permissions
- `canPlaceOrder()` - Check if user can place orders
- `canCancelOrder()` - Check if user can cancel orders
- `canUpdatePaymentMethod()` - Check if user can update payment methods
- `filterByCountry()` - Filter data by country based on role
- `getRoleDisplayName()` - Get user-friendly role name

#### `lib/api.ts`
- Axios-based API service layer
- Mock API functions with fallback data
- JWT token injection in request headers
- Ready for backend integration

## 🚀 Getting Started

### Installation

```bash
cd frontend
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build

```bash
npm run build
npm start
```

## 🔐 Authentication Flow

1. User selects a seed user from dropdown on `/login`
2. User context is stored in localStorage (mock JWT token)
3. User is redirected to `/dashboard`
4. All protected routes check authentication via `ProtectedRoute`
5. Role-based UI elements are conditionally rendered

## 🌍 Country Filtering Implementation

The application implements country-level data filtering:

1. **API Layer:** All API calls return full data
2. **Frontend Filtering:** `filterByCountry()` utility filters data based on:
   - User role (ADMIN sees all, others see country-specific)
   - User country (MANAGER/MEMBER see only their country)
3. **UI Rendering:** Filtered data is displayed in components
4. **Route Guards:** Country checks are performed at route level

## 🎯 Key Features

- ✅ Role-based UI rendering (hide instead of disable)
- ✅ Route-level access control
- ✅ Country-level data filtering
- ✅ Clean, modern UI with Tailwind CSS
- ✅ Loading and empty states
- ✅ Error handling and user feedback
- ✅ Responsive design
- ✅ Type-safe with TypeScript

## 📝 Environment Variables

Create a `.env.local` file (optional):

```env
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

If not set, the app uses mock data fallbacks.

## 🔄 Backend Integration

The frontend is ready for backend integration:

1. Update `API_BASE_URL` in `lib/constants.ts` or use environment variable
2. Replace mock API functions in `lib/api.ts` with actual API endpoints
3. Ensure backend returns data in the expected format (see `types/index.ts`)
4. Backend should validate JWT tokens and enforce RBAC

## 📦 Project Structure

```
.
├── backend/
└── frontend/
    ├── app/
    │   ├── cart/
    │   ├── checkout/
    │   ├── dashboard/
    │   ├── login/
    │   ├── orders/
    │   ├── payments/
    │   ├── restaurants/
    │   ├── unauthorized/
    │   ├── layout.tsx
    │   ├── page.tsx
    │   └── globals.css
    ├── components/
    │   ├── Navbar.tsx
    │   ├── ProtectedRoute.tsx
    │   └── UnauthorizedBanner.tsx
    ├── contexts/
    │   ├── AuthContext.tsx
    │   └── CartContext.tsx
    ├── lib/
    │   ├── api.ts
    │   ├── constants.ts
    │   └── rbac.ts
    ├── types/
    │   └── index.ts
    └── README.md
```

## 🧪 Testing Different Roles

1. **Login as ADMIN (Nick Fury):**
   - Should see all restaurants from all countries
   - Can access all features including payments
   - Can see all orders

2. **Login as MANAGER (Captain Marvel - INDIA):**
   - Should see only INDIA restaurants
   - Can place and cancel orders
   - Cannot access payments page
   - Sees only INDIA orders

3. **Login as MEMBER (Thanos - INDIA):**
   - Should see only INDIA restaurants
   - Can add items to cart
   - Cannot see checkout button
   - Cannot cancel orders
   - Sees only own orders

## 📚 Notes

- This is a **frontend-only** implementation
- Backend APIs are mocked with fallback data
- JWT tokens are stored in localStorage (for demo purposes)
- In production, use httpOnly cookies for JWT storage
- All RBAC logic is implemented on the frontend
- Backend should also implement RBAC for security

## 🎨 UI/UX Principles

- **Hide over Disable:** Buttons are hidden rather than disabled when user lacks permission
- **Clear Feedback:** Unauthorized access shows clear messages
- **Loading States:** All async operations show loading indicators
- **Empty States:** Empty data shows helpful messages
- **Responsive:** Works on mobile, tablet, and desktop
- **Accessible:** Semantic HTML and proper ARIA labels

---

Built with ❤️ using Next.js 14, TypeScript, and Tailwind CSS
