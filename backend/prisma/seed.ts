import { PrismaClient, UserRole, Country, PaymentMethodType } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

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
  const restaurantIndia1 = await prisma.restaurant.create({
    data: {
      name: 'Spice Garden',
      country: Country.India,
      isActive: true,
    },
  });

  const restaurantIndia2 = await prisma.restaurant.create({
    data: {
      name: 'Tandoor Express',
      country: Country.India,
      isActive: true,
    },
  });

  const restaurantAmerica1 = await prisma.restaurant.create({
    data: {
      name: 'Burger Palace',
      country: Country.America,
      isActive: true,
    },
  });

  const restaurantAmerica2 = await prisma.restaurant.create({
    data: {
      name: 'Pizza Corner',
      country: Country.America,
      isActive: true,
    },
  });

  console.log('✅ Restaurants created');

  // Create Menu Items for India restaurants
  console.log('📋 Creating menu items...');
  await prisma.menuItem.createMany({
    data: [
      {
        restaurantId: restaurantIndia1.id,
        name: 'Butter Chicken',
        price: 350.00,
      },
      {
        restaurantId: restaurantIndia1.id,
        name: 'Biryani',
        price: 280.00,
      },
      {
        restaurantId: restaurantIndia1.id,
        name: 'Naan',
        price: 40.00,
      },
      {
        restaurantId: restaurantIndia2.id,
        name: 'Paneer Tikka',
        price: 320.00,
      },
      {
        restaurantId: restaurantIndia2.id,
        name: 'Dal Makhani',
        price: 200.00,
      },
      {
        restaurantId: restaurantIndia2.id,
        name: 'Gulab Jamun',
        price: 80.00,
      },
      // America restaurants
      {
        restaurantId: restaurantAmerica1.id,
        name: 'Classic Burger',
        price: 8.99,
      },
      {
        restaurantId: restaurantAmerica1.id,
        name: 'Cheese Burger',
        price: 9.99,
      },
      {
        restaurantId: restaurantAmerica1.id,
        name: 'French Fries',
        price: 4.99,
      },
      {
        restaurantId: restaurantAmerica2.id,
        name: 'Margherita Pizza',
        price: 12.99,
      },
      {
        restaurantId: restaurantAmerica2.id,
        name: 'Pepperoni Pizza',
        price: 14.99,
      },
      {
        restaurantId: restaurantAmerica2.id,
        name: 'Garlic Bread',
        price: 5.99,
      },
    ],
  });

  console.log('✅ Menu items created');

  // Create Payment Methods
  console.log('💳 Creating payment methods...');
  await prisma.paymentMethod.create({
    data: {
      userId: nickFury.id,
      type: PaymentMethodType.CARD,
      last4Digits: '1234',
    },
  });

  await prisma.paymentMethod.create({
    data: {
      userId: captainMarvel.id,
      type: PaymentMethodType.UPI,
      last4Digits: '5678',
    },
  });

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
