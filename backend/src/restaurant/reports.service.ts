import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma, SessionPaymentMethod, StaffRole } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { addDays, assertDate, localDate, startOfLocalDate } from './dates';
import { StaffAccessService } from './staff-access.service';

const MAX_DAYS = 92;

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: StaffAccessService,
  ) {}

  /** Sales for an inclusive range of local dates. Cashiers see one day. */
  async getSales(
    userId: string,
    restaurantId: string,
    from?: string,
    to?: string,
  ) {
    const { restaurant, role } = await this.access.requireMembership(
      userId,
      restaurantId,
      [StaffRole.OWNER_ADMIN, StaffRole.CASHIER],
    );
    const { timezone } = restaurant;
    const last = to ?? localDate(new Date(), timezone);
    const first = from ?? last;
    assertDate(first);
    assertDate(last);
    const dates: string[] = [];
    for (
      let day = first;
      day <= last && dates.length <= MAX_DAYS;
      day = addDays(day, 1)
    ) {
      dates.push(day);
    }
    if (!dates.length || dates.length > MAX_DAYS) {
      throw new BadRequestException(`Choose a range of 1 to ${MAX_DAYS} days`);
    }
    if (role === StaffRole.CASHIER && dates.length > 1) {
      throw new ForbiddenException('Your role can view one day at a time');
    }

    const start = startOfLocalDate(first, timezone);
    const end = startOfLocalDate(addDays(last, 1), timezone);
    const paidInRange = Prisma.sql`
      FROM "session_payments" p
      JOIN "table_sessions" s ON s."id" = p."sessionId"
      WHERE s."restaurantId" = ${restaurantId}
        AND p."createdAt" >= (${start}::timestamptz AT TIME ZONE 'UTC')
        AND p."createdAt" < (${end}::timestamptz AT TIME ZONE 'UTC')`;
    // Timestamps are stored in UTC without a zone.
    const local = Prisma.sql`(p."createdAt" AT TIME ZONE 'UTC' AT TIME ZONE ${timezone})`;

    const [days, hours, methods, items] = await Promise.all([
      this.prisma.$queryRaw<
        Array<{ date: string; total: bigint; tax: bigint; bills: bigint }>
      >`SELECT to_char(${local}, 'YYYY-MM-DD') AS "date",
          SUM(p."amountMinor")::bigint AS "total",
          COALESCE(SUM(s."taxMinor"), 0)::bigint AS "tax",
          COUNT(*) AS "bills"
        ${paidInRange} GROUP BY 1`,
      this.prisma.$queryRaw<Array<{ hour: number; total: bigint }>>`
        SELECT EXTRACT(HOUR FROM ${local})::int AS "hour",
          SUM(p."amountMinor")::bigint AS "total"
        ${paidInRange} GROUP BY 1 ORDER BY 1`,
      this.prisma.$queryRaw<
        Array<{ method: SessionPaymentMethod; total: bigint; bills: bigint }>
      >`SELECT p."method"::text AS "method",
          SUM(p."amountMinor")::bigint AS "total", COUNT(*) AS "bills"
        ${paidInRange} GROUP BY 1 ORDER BY 2 DESC`,
      this.prisma.$queryRaw<
        Array<{ name: string; quantity: bigint; total: bigint }>
      >`SELECT i."itemNameSnapshot" AS "name",
          SUM(i."quantity")::bigint AS "quantity",
          SUM(i."lineSubtotalMinor")::bigint AS "total"
        FROM "dining_order_items" i
        JOIN "dining_orders" o ON o."id" = i."orderId"
        WHERE o."status" NOT IN ('REJECTED', 'CANCELLED')
          AND o."sessionId" IN (SELECT s."id" ${paidInRange})
        GROUP BY 1 ORDER BY 2 DESC, 3 DESC LIMIT 10`,
    ]);

    const byDate = new Map(days.map((day) => [day.date, day]));
    const series = dates.map((date) => ({
      date,
      totalMinor: Number(byDate.get(date)?.total ?? 0),
      taxMinor: Number(byDate.get(date)?.tax ?? 0),
      bills: Number(byDate.get(date)?.bills ?? 0),
    }));
    const sum = (key: 'totalMinor' | 'taxMinor' | 'bills') =>
      series.reduce((total, day) => total + day[key], 0);
    return {
      from: first,
      to: last,
      currencyCode: restaurant.currencyCode,
      totalMinor: sum('totalMinor'),
      taxMinor: sum('taxMinor'),
      bills: sum('bills'),
      days: series,
      hours: hours.map(({ hour, total }) => ({
        hour,
        totalMinor: Number(total),
      })),
      methods: methods.map(({ method, total, bills }) => ({
        method,
        totalMinor: Number(total),
        bills: Number(bills),
      })),
      topItems: items.map(({ name, quantity, total }) => ({
        name,
        quantity: Number(quantity),
        totalMinor: Number(total),
      })),
    };
  }
}
