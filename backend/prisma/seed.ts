import {
  Diet,
  DiningOrderStatus,
  Prisma,
  PrismaClient,
  SessionPaymentMethod,
  StaffRole,
  TableSessionStatus,
  TaxPricingMode,
  UserRole,
} from '@prisma/client';
import type { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import type { PrismaService } from '../src/common/prisma/prisma.service';
import { addDays, localDate, startOfLocalDate } from '../src/restaurant/dates';
import { computeBill } from '../src/restaurant/money';
import { TableQrService } from '../src/restaurant/table-qr.service';

/** Creates one demo restaurant with 30 days of invented sales. Local use only. */

const PASSWORD = 'jeemno-demo';
const TIMEZONE = 'Asia/Kolkata';
const STAFF: Array<[email: string, name: string, role: StaffRole]> = [
  ['owner@example.com', 'Asha Rao', StaffRole.OWNER_ADMIN],
  ['kitchen@example.com', 'Imran Sheikh', StaffRole.KITCHEN],
  ['waiter@example.com', 'Meera Das', StaffRole.WAITER],
  ['cashier@example.com', 'Joseph Kurian', StaffRole.CASHIER],
];
type Dish = [
  name: string,
  rupees: number,
  diet: Diet,
  description: string,
  featured?: boolean,
];
const { VEG, NON_VEG, VEGAN, EGG } = Diet;
const MENU: Array<[category: string, dishes: Dish[]]> = [
  [
    'Small plates',
    [
      ['Hara bhara kebab', 240, VEG, 'Spinach and pea patties, mint chutney'],
      [
        'Chicken 65',
        320,
        NON_VEG,
        'Fried chicken, curry leaf, red chilli',
        true,
      ],
      ['Paneer tikka', 310, VEG, 'Charred in the tandoor, pickled onion', true],
      ['Masala omelette', 160, EGG, 'Three eggs, green chilli, coriander'],
    ],
  ],
  [
    'Mains',
    [
      [
        'Butter chicken',
        420,
        NON_VEG,
        'Tandoori chicken in tomato and butter',
        true,
      ],
      ['Dal makhani', 290, VEG, 'Black lentils cooked overnight'],
      ['Lamb rogan josh', 480, NON_VEG, 'Slow-braised with Kashmiri chilli'],
      ['Chana masala', 250, VEGAN, 'Chickpeas, dried mango, ginger'],
      ['Kadhai paneer', 340, VEG, 'Peppers, coriander seed, tomato'],
    ],
  ],
  [
    'Rice and breads',
    [
      [
        'Hyderabadi biryani',
        380,
        NON_VEG,
        'Sealed and steamed, with raita',
        true,
      ],
      ['Jeera rice', 170, VEGAN, 'Basmati with toasted cumin'],
      ['Garlic naan', 80, VEG, 'Baked to order'],
      ['Tandoori roti', 40, VEGAN, 'Whole wheat'],
    ],
  ],
  [
    'Sweets',
    [
      ['Gulab jamun', 120, VEG, 'Two pieces, warm syrup'],
      ['Mango kulfi', 140, VEG, 'Set with pistachio'],
    ],
  ],
  [
    'Drinks',
    [
      ['Masala chai', 60, VEG, 'Ginger and cardamom'],
      ['Sweet lassi', 110, VEG, 'Thick, with saffron'],
      ['Fresh lime soda', 90, VEGAN, 'Sweet, salted or both'],
    ],
  ],
];

const prisma = new PrismaClient();
const tableQr = new TableQrService(
  prisma as PrismaService,
  {
    get: (key: string) => process.env[key],
    getOrThrow: (key: string) => {
      if (!process.env[key]) throw new Error(`${key} is not set`);
      return process.env[key];
    },
  } as unknown as ConfigService,
);

// Fixed sequence, so every seed produces the same demo.
let state = 20261;
const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The demo seed must not run in production.');
  }
  if (await prisma.user.count({ where: { email: STAFF[0][0] } })) {
    console.log('Demo data already exists. Nothing to do.');
    return;
  }

  const restaurant = await prisma.restaurant.create({
    data: {
      name: 'Spice Garden',
      currencyCode: 'INR',
      timezone: TIMEZONE,
      taxPricingMode: TaxPricingMode.EXCLUSIVE,
      address: '14 Church Street, Bengaluru 560001',
      phone: '+91 80 5550 0142',
      upiId: 'spicegarden@examplebank',
    },
  });
  const restaurantId = restaurant.id;
  const password = await bcrypt.hash(PASSWORD, 10);
  const staffIds: string[] = [];
  for (const [email, name, role] of STAFF) {
    const user = await prisma.user.create({
      data: {
        email,
        name,
        password,
        role: UserRole.MEMBER,
        staffMemberships: { create: { restaurantId, role } },
      },
    });
    staffIds.push(user.id);
  }

  const dishes: Array<{ id: string; name: string; priceMinor: number }> = [];
  for (const [sortOrder, [name, items]] of MENU.entries()) {
    const category = await prisma.menuCategory.create({
      data: { restaurantId, name, sortOrder, taxRateBps: 500 },
    });
    for (const [dish, rupees, diet, description, isFeatured] of items) {
      dishes.push(
        await prisma.menuItem.create({
          data: {
            restaurantId,
            categoryId: category.id,
            name: dish,
            description,
            diet,
            isFeatured,
            price: rupees,
            priceMinor: rupees * 100,
          },
        }),
      );
    }
  }

  const tables = Array.from({ length: 12 }, (_, index) => {
    const id = randomUUID();
    return {
      id,
      restaurantId,
      name: `Table ${index + 1}`,
      qrTokenHash: tableQr.hash(tableQr.token(id, 1)),
    };
  });
  await prisma.restaurantTable.createMany({ data: tables });

  // Past bills
  const today = localDate(new Date(), TIMEZONE);
  const sessions: Prisma.TableSessionCreateManyInput[] = [];
  const orders: Prisma.DiningOrderCreateManyInput[] = [];
  const items: Prisma.DiningOrderItemCreateManyInput[] = [];
  const payments: Prisma.SessionPaymentCreateManyInput[] = [];
  let billNumber = 0;
  for (let ago = 30; ago >= 0; ago -= 1) {
    const day = addDays(today, -ago);
    const midnight = startOfLocalDate(day, TIMEZONE).getTime();
    const weekend = [0, 5, 6].includes(
      new Date(`${day}T00:00:00Z`).getUTCDay(),
    );
    const bills = 7 + Math.floor(random() * 6) + (weekend ? 7 : 0);
    for (let n = 0; n < bills; n += 1) {
      const hour = pick([12, 13, 13, 14, 17, 19, 20, 20, 20, 21, 21, 22]);
      const closedAt = new Date(midnight + (hour + random()) * 3_600_000);
      if (closedAt.getTime() > Date.now()) continue;
      const openedAt = new Date(closedAt.getTime() - 55 * 60_000);
      const lines = new Map<string, (typeof dishes)[number]>();
      for (let line = 0; line < 3 + Math.floor(random() * 4); line += 1) {
        const dish = pick(dishes);
        lines.set(dish.id, dish);
      }
      const orderItems = [...lines.values()].map((dish) => {
        const quantity = 1 + Math.floor(random() * 3);
        return {
          menuItemId: dish.id,
          itemNameSnapshot: dish.name,
          quantity,
          unitPriceMinorSnapshot: dish.priceMinor,
          taxRateBpsSnapshot: 500,
          lineSubtotalMinor: dish.priceMinor * quantity,
        };
      });
      const bill = computeBill(
        [{ status: 'SERVED', items: orderItems }],
        false,
      );
      const sessionId = randomUUID();
      const orderId = randomUUID();
      billNumber += 1;
      sessions.push({
        id: sessionId,
        restaurantId,
        tableId: pick(tables).id,
        status: TableSessionStatus.CLOSED,
        openedAt,
        closedAt,
        billNumber,
        subtotalMinor: bill.subtotalMinor,
        taxMinor: bill.taxMinor,
        totalMinor: bill.totalMinor,
        taxPricingModeSnapshot: TaxPricingMode.EXCLUSIVE,
        currencyCodeSnapshot: 'INR',
        closedByUserId: staffIds[3],
      });
      orders.push({
        id: orderId,
        sessionId,
        roundNumber: 1,
        idempotencyKey: randomUUID(),
        requestHash: 'seed',
        status: DiningOrderStatus.SERVED,
        createdAt: openedAt,
        approvedAt: openedAt,
      });
      items.push(...orderItems.map((item) => ({ ...item, orderId })));
      payments.push({
        sessionId,
        amountMinor: bill.totalMinor,
        method: pick([
          SessionPaymentMethod.UPI,
          SessionPaymentMethod.UPI,
          SessionPaymentMethod.UPI,
          SessionPaymentMethod.CASH,
          SessionPaymentMethod.CARD,
        ]),
        recordedByUserId: staffIds[3],
        createdAt: closedAt,
      });
    }
  }

  // Live service
  const live: Array<
    [
      table: number,
      status: DiningOrderStatus,
      minutes: number,
      dishes: number[],
    ]
  > = [
    [1, DiningOrderStatus.SERVED, 48, [4, 11, 15]],
    [1, DiningOrderStatus.READY, 16, [13]],
    [2, DiningOrderStatus.PREPARING, 14, [9, 16]],
    [4, DiningOrderStatus.ACCEPTED, 6, [2, 5, 11]],
    [6, DiningOrderStatus.SERVED, 62, [6, 10, 12, 17]],
    [8, DiningOrderStatus.PENDING_APPROVAL, 1, [0, 7]],
    [10, DiningOrderStatus.PENDING_APPROVAL, 3, [1, 9]],
  ];
  const openSessions = new Map<number, { id: string; rounds: number }>();
  for (const [table, status, minutes, indexes] of live) {
    const createdAt = new Date(Date.now() - minutes * 60_000);
    let session = openSessions.get(table);
    if (!session) {
      session = { id: randomUUID(), rounds: 0 };
      openSessions.set(table, session);
      sessions.push({
        id: session.id,
        restaurantId,
        tableId: tables[table].id,
        openedAt: createdAt,
      });
    }
    session.rounds += 1;
    const orderId = randomUUID();
    orders.push({
      id: orderId,
      sessionId: session.id,
      roundNumber: session.rounds,
      idempotencyKey: randomUUID(),
      requestHash: 'seed',
      status,
      createdAt,
      approvedAt: status === 'PENDING_APPROVAL' ? null : createdAt,
      readyAt: status === 'READY' ? new Date() : null,
      notes: table === 4 ? 'Less spicy, please' : null,
    });
    items.push(
      ...indexes.map((index, line) => ({
        orderId,
        menuItemId: dishes[index].id,
        itemNameSnapshot: dishes[index].name,
        quantity: line === 1 ? 2 : 1,
        unitPriceMinorSnapshot: dishes[index].priceMinor,
        taxRateBpsSnapshot: 500,
        lineSubtotalMinor: dishes[index].priceMinor * (line === 1 ? 2 : 1),
      })),
    );
  }

  await prisma.tableSession.createMany({ data: sessions });
  await prisma.diningOrder.createMany({ data: orders });
  await prisma.diningOrderItem.createMany({ data: items });
  await prisma.sessionPayment.createMany({ data: payments });
  await prisma.restaurant.update({
    where: { id: restaurantId },
    data: { nextBillNumber: billNumber + 1 },
  });
  await prisma.serviceRequest.create({
    data: { restaurantId, tableId: tables[6].id, type: 'BILL' },
  });

  const firstTable = await prisma.restaurantTable.findUniqueOrThrow({
    where: { id: tables[0].id },
  });
  console.log(`Demo restaurant ready. Password for every account: ${PASSWORD}`);
  for (const [email, , role] of STAFF) console.log(`  ${role}: ${email}`);
  console.log(`Guest menu for Table 1: ${tableQr.url(firstTable)}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
