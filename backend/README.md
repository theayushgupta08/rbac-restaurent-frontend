# RBAC Restaurant Backend

A production-ready NestJS backend for a food ordering system with **Role-Based Access Control (RBAC)** and **Country-based Relational Access Control**.

## 🧱 Tech Stack

- **Language**: TypeScript
- **Framework**: NestJS
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Authentication**: JWT (Access + Refresh tokens)
- **Architecture**: Clean Architecture (Controller → Service → Repository)
- **Validation**: class-validator
- **API Style**: REST
- **Documentation**: Swagger (OpenAPI)

## 🧠 Business Context

Nick Fury (Admin) owns a company with employees across different countries:

| Name | Role | Country |
|------|------|---------|
| Nick Fury | ADMIN | Global |
| Captain Marvel | MANAGER | India |
| Captain America | MANAGER | America |
| Thanos | MEMBER | India |
| Thor | MEMBER | India |
| Travis | MEMBER | America |

## 🔐 RBAC Rules

| Action | ADMIN | MANAGER | MEMBER |
|--------|-------|---------|--------|
| View restaurants & menus | ✅ | ✅ | ✅ |
| Create order (add items) | ✅ | ✅ | ✅ |
| Checkout & pay | ✅ | ✅ | ❌ |
| Cancel order | ✅ | ✅ | ❌ |
| Update payment method | ✅ | ❌ | ❌ |

## 🌍 Country-based Access Control (CRITICAL)

**Relational Access Control** is enforced at both API and database levels:

- **ADMIN**: Can access all countries
- **MANAGER / MEMBER**: 
  - Can only view restaurants, orders, users belonging to their own country
  - Cannot access data of another country
  - Enforced at:
    - API layer (Guards)
    - Database query level (Prisma filters)
    - Not just frontend filtering

## 📦 Core Entities

- **User**: id, name, email, password, role, country, createdAt
- **Restaurant**: id, name, country, isActive
- **MenuItem**: id, restaurantId, name, price
- **Order**: id, userId, country, status, totalAmount
- **OrderItem**: orderId, menuItemId, quantity
- **PaymentMethod**: id, userId, type, last4Digits

## 🚀 Setup Instructions

### Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)
- npm or yarn

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Variables

Create a `.env` file in the root directory:

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/rbac_restaurant?schema=public"

# JWT
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_ACCESS_TOKEN_EXPIRATION="15m"
JWT_REFRESH_TOKEN_EXPIRATION="7d"

# Application
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:3001
```

### 3. Database Setup

```bash
# Generate Prisma Client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed the database
npm run prisma:seed
```

### 4. Start the Application

```bash
# Development mode
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

The API will be available at `http://localhost:3000`
Swagger documentation at `http://localhost:3000/api`

## 📘 API Endpoints

### Auth

- `POST /api/auth/login` - User login
- `POST /api/auth/refresh` - Refresh access token

### Restaurants

- `GET /api/restaurants` - Get all restaurants (filtered by country)
- `GET /api/restaurants/:id` - Get restaurant by ID
- `GET /api/restaurants/:id/menu` - Get menu items for a restaurant

### Orders

- `POST /api/orders` - Create a new order
- `POST /api/orders/:id/items` - Add item to order
- `POST /api/orders/:id/checkout` - Checkout and pay (ADMIN/MANAGER only)
- `POST /api/orders/:id/cancel` - Cancel order (ADMIN/MANAGER only)
- `GET /api/orders` - Get all orders for current user
- `GET /api/orders/:id` - Get order by ID

### Payments

- `PUT /api/payments/method` - Update payment method (ADMIN only)
- `GET /api/payments/method` - Get current user payment method

### Users

- `GET /api/users` - Get all users (ADMIN/MANAGER only, filtered by country)
- `GET /api/users/:id` - Get user by ID (ADMIN/MANAGER only)

## 🔑 Test Credentials

All users have the password: `password123`

| Email | Role | Country |
|-------|------|---------|
| nick.fury@example.com | ADMIN | Global |
| captain.marvel@example.com | MANAGER | India |
| captain.america@example.com | MANAGER | America |
| thanos@example.com | MEMBER | India |
| thor@example.com | MEMBER | India |
| travis@example.com | MEMBER | America |

## 🛡️ Security Implementation

### Guards

1. **JwtAuthGuard**: Validates JWT tokens
2. **RolesGuard**: Enforces role-based access
3. **CountryGuard**: Enforces country-based access (enabled via decorator)

### Access Control Flow

1. **JWT Authentication**: All protected routes require valid JWT token
2. **Role Check**: `@Roles()` decorator specifies allowed roles
3. **Country Filtering**: Applied at repository level using Prisma queries
   - ADMIN: No country filter
   - MANAGER/MEMBER: `WHERE country = user.country`

### Example: Country Enforcement

```typescript
// Repository level
async findAll(userRole: UserRole, userCountry: Country) {
  const where: any = {};
  
  if (userRole !== UserRole.ADMIN) {
    where.country = userCountry; // Enforced at DB level
  }
  
  return this.prisma.restaurant.findMany({ where });
}
```

## 📁 Project Structure

```
src/
├── auth/                 # Authentication module
│   ├── dto/             # Data Transfer Objects
│   ├── repositories/     # Data access layer
│   ├── strategies/       # JWT strategies
│   ├── auth.controller.ts
│   ├── auth.service.ts
│   └── auth.module.ts
├── users/                # Users module
├── restaurants/          # Restaurants module
├── menu/                 # Menu module
├── orders/               # Orders module
├── payments/             # Payments module
├── common/               # Shared utilities
│   ├── decorators/      # Custom decorators
│   ├── guards/          # Auth & access guards
│   ├── filters/         # Exception filters
│   ├── interceptors/    # Response interceptors
│   └── prisma/          # Prisma service
├── app.module.ts
└── main.ts
```

## 🧪 Testing

```bash
# Unit tests
npm run test

# E2E tests
npm run test:e2e

# Test coverage
npm run test:cov
```

## 📝 Database Migrations

```bash
# Create a new migration
npm run prisma:migrate

# Reset database (WARNING: deletes all data)
npx prisma migrate reset

# View database in Prisma Studio
npx prisma studio
```

## 🔍 Swagger Documentation

Once the application is running, visit:
- **Swagger UI**: http://localhost:3000/api
- All endpoints are documented with request/response schemas
- Use the "Authorize" button to add JWT token for protected endpoints

## 🎯 Key Features

1. **Clean Architecture**: Separation of concerns (Controller → Service → Repository)
2. **Type Safety**: Full TypeScript with Prisma types
3. **Validation**: DTO validation using class-validator
4. **Security**: JWT authentication with refresh tokens
5. **Access Control**: Multi-level (Role + Country) enforcement
6. **Database-Level Filtering**: Country access enforced in Prisma queries
7. **API Documentation**: Auto-generated Swagger docs
8. **Error Handling**: Global exception filters
9. **Response Transformation**: Consistent API responses

## 🚨 Important Notes

1. **Country Access Control**: This is enforced at the database query level, not just in the application layer. Non-ADMIN users cannot access data from other countries even if they try to bypass the API.

2. **RBAC Enforcement**: Role-based permissions are checked at both the guard level and service level for defense in depth.

3. **JWT Tokens**: 
   - Access tokens expire in 15 minutes (configurable)
   - Refresh tokens expire in 7 days (configurable)
   - Store refresh tokens securely on the client

4. **Password Security**: All passwords are hashed using bcrypt with salt rounds of 10.

## 📚 Additional Resources

- [NestJS Documentation](https://docs.nestjs.com)
- [Prisma Documentation](https://www.prisma.io/docs)
- [JWT Best Practices](https://datatracker.ietf.org/doc/html/rfc8725)

## 📄 License

This project is private and proprietary.
