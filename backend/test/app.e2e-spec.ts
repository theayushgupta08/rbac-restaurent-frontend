import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { AppModule } from '../src/app.module';
import { MailService, type Mail } from '../src/common/mail/mail.service';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { configureApp } from '../src/configure-app';

/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */

type Reply = { status: number; body: any };

describe('Jeemno API (needs an empty PostgreSQL database)', () => {
  let app: NestExpressApplication;
  let base: string;
  let nextIp = 1;
  const outbox: Mail[] = [];

  // Each call comes from its own address so rate limits do not interfere.
  async function call(
    method: string,
    path: string,
    options: { token?: string; body?: unknown; ip?: string } = {},
  ): Promise<Reply> {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For':
          options.ip ?? `10.0.${nextIp >> 8}.${nextIp++ & 255}`,
        ...(options.token && { Authorization: `Bearer ${options.token}` }),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    const json: any = await response.json();
    return { status: response.status, body: json.data ?? json };
  }

  async function register(name: string) {
    const email = `${name.toLowerCase()}-${randomUUID()}@example.com`;
    const { status, body } = await call('POST', '/auth/register', {
      body: {
        name,
        email,
        password: 'correct-horse',
        restaurantName: `${name}'s place`,
        currencyCode: 'INR',
        timezone: 'Asia/Kolkata',
      },
    });
    expect(status).toBe(201);
    const id: string = body.user.memberships[0].restaurantId;
    return {
      email,
      token: body.accessToken as string,
      refreshToken: body.refreshToken as string,
      id,
      root: `/staff/restaurants/${id}`,
    };
  }

  async function join(
    owner: { token: string; root: string },
    role: string,
  ): Promise<string> {
    const invite = await call('POST', `${owner.root}/invites`, {
      token: owner.token,
      body: { name: role, role },
    });
    const inviteToken = invite.body.url.split('/join/')[1];
    const joined = await call('POST', `/public/invites/${inviteToken}/accept`, {
      body: {
        name: role,
        email: `${role}-${randomUUID()}@example.com`,
        password: 'staff-password',
      },
    });
    expect(joined.status).toBe(200);
    return joined.body.accessToken;
  }

  /** An owner with two dishes and one table. */
  async function openRestaurant() {
    const owner = await register('Asha');
    const auth = { token: owner.token };
    const category = await call('POST', `${owner.root}/categories`, {
      ...auth,
      body: { name: 'Mains', taxRateBps: 500 },
    });
    const dish = await call('POST', `${owner.root}/menu-items`, {
      ...auth,
      body: { name: 'Dal', priceMinor: 20000, categoryId: category.body.id },
    });
    const drink = await call('POST', `${owner.root}/menu-items`, {
      ...auth,
      body: { name: 'Lassi', priceMinor: 8000 },
    });
    await call('POST', `${owner.root}/tables/bulk`, {
      ...auth,
      body: { count: 1 },
    });
    const tables = await call('GET', `${owner.root}/tables`, auth);
    return {
      ...owner,
      categoryId: category.body.id as string,
      dishId: dish.body.id as string,
      drinkId: drink.body.id as string,
      tableId: tables.body[0].id as string,
      qr: `/public/qr/${tables.body[0].qrUrl.split('/qr/')[1]}`,
    };
  }

  const orderOf = (...lines: Array<[string, number]>) => ({
    idempotencyKey: randomUUID(),
    items: lines.map(([menuItemId, quantity]) => ({ menuItemId, quantity })),
  });

  beforeAll(async () => {
    process.env.TRUST_PROXY_HOPS = '1';
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue({
        available: true,
        send: (mail: Mail) => Promise.resolve(void outbox.push(mail)),
      })
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app);
    await app.listen(0, '127.0.0.1');
    base = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api`;
  });

  afterAll(() => app.close());

  it('serves a table from first order to paid bill', async () => {
    const r = await openRestaurant();
    const [kitchen, waiter, cashier] = await Promise.all([
      join(r, 'KITCHEN'),
      join(r, 'WAITER'),
      join(r, 'CASHIER'),
    ]);

    // Scanning alone does not open a bill.
    expect((await call('GET', `${r.qr}/table`)).body.session).toBeNull();

    const order = orderOf([r.dishId, 2], [r.drinkId, 1]);
    const placed = await call('POST', `${r.qr}/orders`, { body: order });
    expect(placed.body.order.status).toBe('PENDING_APPROVAL');
    const retried = await call('POST', `${r.qr}/orders`, { body: order });
    expect(retried.body).toMatchObject({
      duplicate: true,
      order: { id: placed.body.order.id },
    });

    const statusUrl = `${r.root}/orders/${placed.body.order.id}/status`;
    const move = (token: string, status: string) =>
      call('PATCH', statusUrl, { token, body: { status } });
    expect((await move(waiter, 'ACCEPTED')).status).toBe(403);
    expect((await move(kitchen, 'ACCEPTED')).status).toBe(200);
    const lateCancel = await call(
      'POST',
      `${r.qr}/orders/${placed.body.order.id}/cancel`,
    );
    expect(lateCancel.status).toBe(409);
    expect((await move(kitchen, 'READY')).status).toBe(409);
    await move(kitchen, 'PREPARING');
    await move(kitchen, 'READY');

    // 2 × 200.00 + 5% + 80.00 untaxed
    const settleUrl = `${r.root}/sessions/${placed.body.sessionId}/settle`;
    const payment = {
      method: 'UPI',
      expectedTotalMinor: 50000,
      reference: 'T1',
    };
    expect(
      (await call('POST', settleUrl, { token: cashier, body: payment })).status,
    ).toBe(409);
    expect((await move(kitchen, 'SERVED')).status).toBe(403);
    expect((await move(waiter, 'SERVED')).status).toBe(200);
    expect(
      (await call('POST', settleUrl, { token: waiter, body: payment })).status,
    ).toBe(403);
    expect(
      (
        await call('POST', settleUrl, {
          token: cashier,
          body: { ...payment, expectedTotalMinor: 1 },
        })
      ).status,
    ).toBe(409);
    const settled = await call('POST', settleUrl, {
      token: cashier,
      body: payment,
    });
    expect(settled.body).toMatchObject({
      status: 'CLOSED',
      billNumber: 1,
      bill: { subtotalMinor: 48000, taxMinor: 2000, totalMinor: 50000 },
      payment: { method: 'UPI', reference: 'T1' },
    });

    const guestBill = await call(
      'GET',
      `${r.qr}/sessions/${placed.body.sessionId}`,
    );
    expect(guestBill.body.bill.totalMinor).toBe(50000);
    expect((await call('GET', `${r.qr}/table`)).body.session).toBeNull();

    const report = await call('GET', `${r.root}/reports/sales`, {
      token: r.token,
    });
    expect(report.body).toMatchObject({
      totalMinor: 50000,
      taxMinor: 2000,
      bills: 1,
      methods: [{ method: 'UPI', totalMinor: 50000, bills: 1 }],
      topItems: [{ name: 'Dal', quantity: 2 }, { name: 'Lassi' }],
    });
    const week = await call(
      'GET',
      `${r.root}/reports/sales?from=2026-01-01&to=2026-01-07`,
      { token: cashier },
    );
    expect(week.status).toBe(403);
  });

  it('keeps restaurants apart', async () => {
    const [mine, theirs] = await Promise.all([
      openRestaurant(),
      openRestaurant(),
    ]);
    const auth = { token: mine.token };
    for (const path of ['', '/menu', '/orders', '/floor', '/team', '/tables']) {
      expect((await call('GET', `${theirs.root}${path}`, auth)).status).toBe(
        403,
      );
    }
    // Ids from another restaurant are not found through your own.
    const hijack = await call(
      'PATCH',
      `${mine.root}/menu-items/${theirs.dishId}`,
      { ...auth, body: { priceMinor: 1 } },
    );
    expect(hijack.status).toBe(404);
    const foreignCategory = await call('POST', `${mine.root}/menu-items`, {
      ...auth,
      body: { name: 'X', priceMinor: 1, categoryId: theirs.categoryId },
    });
    expect(foreignCategory.status).toBe(400);
    const foreignDish = await call('POST', `${mine.qr}/orders`, {
      body: orderOf([theirs.dishId, 1]),
    });
    expect(foreignDish.status).toBe(400);
    const placed = await call('POST', `${theirs.qr}/orders`, {
      body: orderOf([theirs.dishId, 1]),
    });
    expect(
      (await call('GET', `${mine.qr}/sessions/${placed.body.sessionId}`))
        .status,
    ).toBe(404);
  });

  it('refuses dishes that are sold out or in a hidden category', async () => {
    const r = await openRestaurant();
    const auth = { token: r.token };
    await call('PUT', `${r.root}/menu-items/${r.drinkId}/availability`, {
      ...auth,
      body: { isAvailable: false },
    });
    const soldOut = await call('POST', `${r.qr}/orders`, {
      body: orderOf([r.drinkId, 1]),
    });
    expect(soldOut).toMatchObject({
      status: 400,
      body: { message: expect.stringContaining('Lassi') },
    });
    await call('PATCH', `${r.root}/categories/${r.categoryId}`, {
      ...auth,
      body: { isActive: false },
    });
    const hidden = await call('POST', `${r.qr}/orders`, {
      body: orderOf([r.dishId, 1]),
    });
    expect(hidden.status).toBe(400);
  });

  it('opens a single bill when guests order at the same moment', async () => {
    const r = await openRestaurant();
    const replies = await Promise.all(
      Array.from({ length: 5 }, () =>
        call('POST', `${r.qr}/orders`, { body: orderOf([r.dishId, 1]) }),
      ),
    );
    expect(new Set(replies.map((reply) => reply.body.sessionId)).size).toBe(1);
    expect(replies.map((reply) => reply.body.order.roundNumber).sort()).toEqual(
      [1, 2, 3, 4, 5],
    );
  });

  it('frees a table whose orders were all rejected', async () => {
    const r = await openRestaurant();
    const auth = { token: r.token };
    const placed = await call('POST', `${r.qr}/orders`, {
      body: orderOf([r.dishId, 1]),
    });
    const release = `${r.root}/sessions/${placed.body.sessionId}/release`;
    expect((await call('POST', release, auth)).status).toBe(409);
    await call('PATCH', `${r.root}/orders/${placed.body.order.id}/status`, {
      ...auth,
      body: { status: 'REJECTED', reason: 'Kitchen closed' },
    });
    expect((await call('POST', release, auth)).status).toBe(201);
  });

  it('lets staff order for a table and answer calls', async () => {
    const r = await openRestaurant();
    const waiter = await join(r, 'WAITER');
    const placed = await call('POST', `${r.root}/tables/${r.tableId}/orders`, {
      token: waiter,
      body: orderOf([r.dishId, 1]),
    });
    expect(placed.body.order).toMatchObject({
      status: 'ACCEPTED',
      placedBy: { name: 'WAITER' },
    });
    const ask = () =>
      call('POST', `${r.qr}/service-requests`, { body: { type: 'BILL' } });
    const [first, second] = [await ask(), await ask()];
    expect(second.body.id).toBe(first.body.id);
    await call('POST', `${r.root}/service-requests/${first.body.id}/resolve`, {
      token: waiter,
    });
    const floor = await call('GET', `${r.root}/floor`, { token: waiter });
    expect(floor.body[0].requests).toEqual([]);
  });

  it('reprints a code without changing it and rotates on request', async () => {
    const r = await openRestaurant();
    const auth = { token: r.token };
    const again = await call('GET', `${r.root}/tables`, auth);
    expect(again.body[0].qrUrl).toContain(r.qr.split('/qr/')[1]);
    const rotated = await call(
      'POST',
      `${r.root}/tables/${r.tableId}/rotate-qr`,
      auth,
    );
    expect((await call('GET', r.qr)).status).toBe(404);
    const next = `/public/qr/${rotated.body.qrUrl.split('/qr/')[1]}`;
    expect((await call('GET', next)).status).toBe(200);
    // Codes printed before derived tokens keep working but cannot be shown.
    await app.get(PrismaService).restaurantTable.update({
      where: { id: r.tableId },
      data: { qrVersion: 99 },
    });
    const legacy = await call('GET', `${r.root}/tables`, auth);
    expect(legacy.body[0].qrUrl).toBeNull();
    expect((await call('GET', next)).status).toBe(200);
  });

  it('protects accounts, tokens and the last owner', async () => {
    const r = await openRestaurant();
    const auth = { token: r.token };
    // A refresh token must not work as an access token, or the reverse.
    expect(
      (await call('GET', '/auth/me', { token: r.refreshToken })).status,
    ).toBe(401);
    expect(
      (await call('POST', '/auth/refresh', { body: { refreshToken: r.token } }))
        .status,
    ).toBe(401);
    const login = await call('POST', '/auth/login', {
      body: { email: ` ${r.email.toUpperCase()} `, password: 'correct-horse' },
    });
    expect(login.status).toBe(200);

    const team = await call('GET', `${r.root}/team`, auth);
    const demote = await call(
      'PATCH',
      `${r.root}/team/${team.body.members[0].id}`,
      { ...auth, body: { role: 'WAITER' } },
    );
    expect(demote.status).toBe(409);

    const changed = await call('POST', '/auth/change-password', {
      ...auth,
      body: { currentPassword: 'correct-horse', newPassword: 'new-password-1' },
    });
    expect(changed.status).toBe(200);
    expect((await call('GET', '/auth/me', auth)).status).toBe(401);
    expect(
      (await call('GET', '/auth/me', { token: changed.body.accessToken }))
        .status,
    ).toBe(200);
  });

  it('resets a forgotten password by email, once', async () => {
    const r = await register('Nila');
    const forgot = (email: string) =>
      call('POST', '/auth/forgot-password', { body: { email } });
    const reset = (token: string, password = 'brand-new-pass') =>
      call('POST', '/auth/reset-password', { body: { token, password } });
    const mails = () => outbox.filter((mail) => mail.to === r.email);
    const waitForMails = async (count: number) => {
      for (let i = 0; i < 100 && mails().length < count; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      expect(mails()).toHaveLength(count);
    };

    // An unknown address gets the same answer and no email.
    const before = outbox.length;
    const unknown = await forgot('nobody@example.com');
    const known = await forgot(` ${r.email.toUpperCase()} `);
    expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
    await waitForMails(1);
    expect(outbox).toHaveLength(before + 1);

    // Only three links can be open at a time.
    for (let count = 2; count <= 3; count += 1) {
      await forgot(r.email);
      await waitForMails(count);
    }
    await forgot(r.email);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(mails()).toHaveLength(3);

    const [first, second, third] = mails().map(
      (mail) => /\/reset\/(\S+)/.exec(mail.text)![1],
    );
    const prisma = app.get(PrismaService);
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: r.email },
      include: { passwordResets: true },
    });
    // The database never holds a usable link.
    expect(JSON.stringify(user.passwordResets)).not.toContain(first);

    expect((await reset('made-up')).status).toBe(400);
    expect((await reset(first, 'short')).status).toBe(400);
    const both = await Promise.all([reset(first), reset(first)]);
    expect(both.map((reply) => reply.status).sort()).toEqual([200, 400]);
    // Using one link cancels the others and signs out old sessions.
    expect((await reset(second)).status).toBe(400);
    expect((await reset(third)).status).toBe(400);
    expect((await call('GET', '/auth/me', { token: r.token })).status).toBe(
      401,
    );
    const login = (password: string) =>
      call('POST', '/auth/login', { body: { email: r.email, password } });
    expect((await login('correct-horse')).status).toBe(401);
    expect((await login('brand-new-pass')).status).toBe(200);

    await forgot(r.email);
    await waitForMails(4);
    await prisma.passwordReset.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const expired = /\/reset\/(\S+)/.exec(mails()[3].text)![1];
    expect((await reset(expired)).status).toBe(400);
  });

  it('requires the password before adding an existing account to a team', async () => {
    const [r, other] = await Promise.all([openRestaurant(), register('Ravi')]);
    const invite = await call('POST', `${r.root}/invites`, {
      token: r.token,
      body: { name: 'Ravi', role: 'WAITER' },
    });
    const url = `/public/invites/${invite.body.url.split('/join/')[1]}`;
    const accept = (password: string) =>
      call('POST', `${url}/accept`, {
        body: { name: 'Ravi', email: other.email, password },
      });
    expect((await accept('wrong-password')).status).toBe(401);
    const joined = await accept('correct-horse');
    expect(joined.body.user.memberships).toHaveLength(2);
    expect((await accept('correct-horse')).status).toBe(404);
  });

  it('stores only real images', async () => {
    const r = await openRestaurant();
    const url = `${r.root}/menu-items/${r.dishId}/image`;
    const upload = (data: Buffer) =>
      call('PUT', url, {
        token: r.token,
        body: { dataBase64: data.toString('base64') },
      });
    expect(
      (await upload(Buffer.from('<script>alert(1)</script>'))).status,
    ).toBe(400);
    const png = Buffer.from('89504e470d0a1a0a00000000', 'hex');
    const saved = await upload(png);
    const image = await fetch(`${base}/public/images/${saved.body.imageId}`);
    expect(image.headers.get('content-type')).toContain('image/png');
    expect(Buffer.from(await image.arrayBuffer()).equals(png)).toBe(true);
  });

  it('limits password guessing', async () => {
    const attempts: number[] = [];
    for (let i = 0; i < 11; i += 1) {
      const reply = await call('POST', '/auth/login', {
        ip: '203.0.113.9',
        body: { email: 'nobody@example.com', password: 'guess' },
      });
      attempts.push(reply.status);
    }
    expect(attempts[0]).toBe(401);
    expect(attempts.at(-1)).toBe(429);
  });
});
