import {
  PrismaClient,
  UserRole,
  Country,
  PaymentMethodType,
  StaffRole,
  TaxPricingMode,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';

const prisma = new PrismaClient();

async function upsertRestaurant(name: string, country: Country) {
  const currencyCode = country === Country.America ? 'USD' : 'INR';
  const timezone =
    country === Country.America ? 'America/New_York' : 'Asia/Kolkata';
  const existing = await prisma.restaurant.findFirst({
    where: { name, country },
    select: { id: true },
  });

  if (existing) {
    return prisma.restaurant.update({
      where: { id: existing.id },
      data: { isActive: true, currencyCode, timezone },
    });
  }

  return prisma.restaurant.create({
    data: { name, country, isActive: true, currencyCode, timezone },
  });
}

async function main() {
  console.log('🌱 Starting seed...');

  // Hash password for all users
  const hashedPassword = await bcrypt.hash('password123', 10);

  // Create Users
  console.log('👥 Creating users...');
  const nickFury = await prisma.user.upsert({
    where: { email: 'nick.fury@example.com' },
    update: {},
    create: {
      name: 'Nick Fury',
      email: 'nick.fury@example.com',
      password: hashedPassword,
      role: UserRole.ADMIN,
      country: Country.India, // Global access, but stored as India
    },
  });

  const captainMarvel = await prisma.user.upsert({
    where: { email: 'captain.marvel@example.com' },
    update: {},
    create: {
      name: 'Captain Marvel',
      email: 'captain.marvel@example.com',
      password: hashedPassword,
      role: UserRole.MANAGER,
      country: Country.India,
    },
  });

  const captainAmerica = await prisma.user.upsert({
    where: { email: 'captain.america@example.com' },
    update: {},
    create: {
      name: 'Captain America',
      email: 'captain.america@example.com',
      password: hashedPassword,
      role: UserRole.MANAGER,
      country: Country.America,
    },
  });

  const thanos = await prisma.user.upsert({
    where: { email: 'thanos@example.com' },
    update: {},
    create: {
      name: 'Thanos',
      email: 'thanos@example.com',
      password: hashedPassword,
      role: UserRole.MEMBER,
      country: Country.India,
    },
  });

  const thor = await prisma.user.upsert({
    where: { email: 'thor@example.com' },
    update: {},
    create: {
      name: 'Thor',
      email: 'thor@example.com',
      password: hashedPassword,
      role: UserRole.MEMBER,
      country: Country.India,
    },
  });

  const travis = await prisma.user.upsert({
    where: { email: 'travis@example.com' },
    update: {},
    create: {
      name: 'Travis',
      email: 'travis@example.com',
      password: hashedPassword,
      role: UserRole.MEMBER,
      country: Country.America,
    },
  });

  console.log('✅ Users created');

  // Create Restaurants
  console.log('🍽️  Creating restaurants...');
  const restaurantIndia1 = await upsertRestaurant(
    'Spice Garden',
    Country.India,
  );
  const restaurantIndia2 = await upsertRestaurant(
    'Tandoor Express',
    Country.India,
  );
  const restaurantAmerica1 = await upsertRestaurant(
    'Burger Palace',
    Country.America,
  );
  const restaurantAmerica2 = await upsertRestaurant(
    'Pizza Corner',
    Country.America,
  );

  console.log('✅ Restaurants created');

  // Keep the existing demo credentials while assigning restaurant-scoped roles.
  const memberships = [
    { userId: nickFury.id, role: StaffRole.OWNER_ADMIN },
    { userId: captainMarvel.id, role: StaffRole.KITCHEN },
    { userId: captainAmerica.id, role: StaffRole.WAITER },
    { userId: thanos.id, role: StaffRole.CASHIER },
    { userId: thor.id, role: StaffRole.KITCHEN },
    { userId: travis.id, role: StaffRole.WAITER },
  ];
  for (const membership of memberships) {
    await prisma.restaurantStaff.upsert({
      where: {
        restaurantId_userId: {
          restaurantId: restaurantIndia1.id,
          userId: membership.userId,
        },
      },
      update: { role: membership.role, isActive: true },
      create: {
        restaurantId: restaurantIndia1.id,
        userId: membership.userId,
        role: membership.role,
      },
    });
  }

  await prisma.restaurant.update({
    where: { id: restaurantIndia1.id },
    data: {
      currencyCode: 'INR',
      timezone: 'Asia/Kolkata',
      taxPricingMode: TaxPricingMode.EXCLUSIVE,
      autoAcceptOrders: false,
    },
  });

  const mains = await prisma.menuCategory.upsert({
    where: {
      restaurantId_name: {
        restaurantId: restaurantIndia1.id,
        name: 'Main courses',
      },
    },
    update: { taxRateBps: 500, isActive: true },
    create: {
      restaurantId: restaurantIndia1.id,
      name: 'Main courses',
      taxRateBps: 500,
    },
  });
  const sides = await prisma.menuCategory.upsert({
    where: {
      restaurantId_name: {
        restaurantId: restaurantIndia1.id,
        name: 'Sides and desserts',
      },
    },
    update: { taxRateBps: 0, isActive: true },
    create: {
      restaurantId: restaurantIndia1.id,
      name: 'Sides and desserts',
      taxRateBps: 0,
    },
  });

  let demoQrToken: string;
  const existingDemoTable = await prisma.restaurantTable.findFirst({
    where: { restaurantId: restaurantIndia1.id, name: 'Table 1' },
    select: { id: true },
  });
  if (!existingDemoTable) {
    demoQrToken = randomBytes(32).toString('base64url');
    await prisma.restaurantTable.create({
      data: {
        restaurantId: restaurantIndia1.id,
        name: 'Table 1',
        qrTokenHash: createHash('sha256').update(demoQrToken).digest('hex'),
      },
    });
    console.log(
      `Demo table QR URL: ${process.env.FRONTEND_URL || 'http://localhost:3001'}/qr/${demoQrToken}`,
    );
  } else {
    console.log(
      'Demo table already exists; use the Owner/Admin QR rotation action to reveal a new URL.',
    );
  }

  // Create Menu Items for India restaurants
  console.log('📋 Creating menu items...');
  const menuItems = [
    {
      restaurantId: restaurantIndia1.id,
      name: 'Butter Chicken',
      price: 350.0,
      priceMinor: 35000,
      categoryId: mains.id,
      isActive: true,
      isAvailable: true,
    },
    {
      restaurantId: restaurantIndia1.id,
      name: 'Biryani',
      price: 280.0,
      priceMinor: 28000,
      categoryId: mains.id,
      isActive: true,
      isAvailable: true,
    },
    {
      restaurantId: restaurantIndia1.id,
      name: 'Naan',
      price: 40.0,
      priceMinor: 4000,
      categoryId: sides.id,
      isActive: true,
      isAvailable: true,
    },
    {
      restaurantId: restaurantIndia2.id,
      name: 'Paneer Tikka',
      price: 320.0,
      priceMinor: 32000,
      isActive: true,
      isAvailable: true,
    },
    {
      restaurantId: restaurantIndia2.id,
      name: 'Dal Makhani',
      price: 200.0,
      priceMinor: 20000,
      isActive: true,
      isAvailable: true,
    },
    {
      restaurantId: restaurantIndia2.id,
      name: 'Gulab Jamun',
      price: 80.0,
      priceMinor: 8000,
      isActive: true,
      isAvailable: true,
    },
    // America restaurants
    {
      restaurantId: restaurantAmerica1.id,
      name: 'Classic Burger',
      price: 8.99,
      priceMinor: 899,
      isActive: true,
      isAvailable: true,
    },
    {
      restaurantId: restaurantAmerica1.id,
      name: 'Cheese Burger',
      price: 9.99,
      priceMinor: 999,
      isActive: true,
      isAvailable: true,
    },
    {
      restaurantId: restaurantAmerica1.id,
      name: 'French Fries',
      price: 4.99,
      priceMinor: 499,
      isActive: true,
      isAvailable: true,
    },
    {
      restaurantId: restaurantAmerica2.id,
      name: 'Margherita Pizza',
      price: 12.99,
      priceMinor: 1299,
      isActive: true,
      isAvailable: true,
    },
    {
      restaurantId: restaurantAmerica2.id,
      name: 'Pepperoni Pizza',
      price: 14.99,
      priceMinor: 1499,
      isActive: true,
      isAvailable: true,
    },
    {
      restaurantId: restaurantAmerica2.id,
      name: 'Garlic Bread',
      price: 5.99,
      priceMinor: 599,
      isActive: true,
      isAvailable: true,
    },
  ];
  for (const menuItem of menuItems) {
    const existing = await prisma.menuItem.findFirst({
      where: {
        restaurantId: menuItem.restaurantId,
        name: menuItem.name,
      },
      select: { id: true },
    });
    if (existing) {
      await prisma.menuItem.update({
        where: { id: existing.id },
        data: menuItem,
      });
    } else {
      await prisma.menuItem.create({ data: menuItem });
    }
  }

  console.log('✅ Menu items created');

  // Create Payment Methods
  console.log('💳 Creating payment methods...');
  const paymentMethods = [
    {
      userId: nickFury.id,
      type: PaymentMethodType.CARD,
      last4Digits: '1234',
    },
    {
      userId: captainMarvel.id,
      type: PaymentMethodType.UPI,
      last4Digits: '5678',
    },
  ];
  for (const paymentMethod of paymentMethods) {
    const existing = await prisma.paymentMethod.findFirst({
      where: paymentMethod,
      select: { id: true },
    });
    if (!existing) {
      await prisma.paymentMethod.create({ data: paymentMethod });
    }
  }

  console.log('✅ Payment methods created');

  console.log('🎉 Seed completed successfully!');
  console.log('\n📝 Test Credentials:');
  console.log('All users have password: password123');
  console.log('Admin: nick.fury@example.com');
  console.log('Manager (India): captain.marvel@example.com');
  console.log('Manager (America): captain.america@example.com');
  console.log('Member (India): thanos@example.com, thor@example.com');
  console.log('Member (America): travis@example.com');
}

main()
  .catch((e) => {
    console.error('❌ Error during seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
