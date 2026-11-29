import { Injectable } from '@nestjs/common';
import { type AdminDailySalesResponse, sumCents } from '@pos/core';

import { PrismaService } from '../../database/prisma.service.js';

interface Day {
  date: string;
  timezone: string;
  start: Date;
  end: Date;
}

@Injectable()
export class DailySalesService {
  constructor(private readonly prisma: PrismaService) {}

  /** One day's sales and returns at a store, by the time each was made (ARCH §13). */
  async day(storeId: string, date?: string): Promise<AdminDailySalesResponse> {
    const { start, end, ...day } = await this.bounds(storeId, date);
    const where = { storeId, occurredAt: { gte: start, lt: end } };
    const terminal = { select: { code: true } };
    // One snapshot, so the totals and the lists agree.
    const [sales, returns] = await this.prisma.$transaction(
      [
        this.prisma.sale.findMany({
          where,
          orderBy: [{ occurredAt: 'desc' }, { receiptNo: 'desc' }],
          include: { terminal, payments: true },
        }),
        this.prisma.saleReturn.findMany({
          where,
          orderBy: [{ occurredAt: 'desc' }, { returnNo: 'desc' }],
          include: { terminal, refunds: true, originalSale: { select: { receiptNo: true } } },
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );

    const completed = sales.filter((sale) => sale.status === 'completed');
    const voided = sales.filter((sale) => sale.status === 'voided');
    const payments = completed.flatMap((sale) => sale.payments);
    const refunds = returns.flatMap((row) => row.refunds);
    const amounts = (rows: { method: string; amountCents: number }[], method?: string) =>
      sumCents(
        rows.filter((row) => !method || row.method === method).map((row) => row.amountCents),
      );
    const salesCents = sumCents(completed.map((sale) => sale.totalCents));
    const refundCents = amounts(refunds);

    return {
      ...day,
      totals: {
        saleCount: completed.length,
        salesCents,
        taxCents: sumCents(completed.map((sale) => sale.taxCents)),
        cashCents: amounts(payments, 'cash'),
        cardCents: amounts(payments, 'card'),
        voidCount: voided.length,
        voidedCents: sumCents(voided.map((sale) => sale.totalCents)),
        returnCount: returns.length,
        refundCents,
        cashRefundCents: amounts(refunds, 'cash'),
        cardRefundCents: amounts(refunds, 'card'),
        netCents: salesCents - refundCents,
      },
      sales: sales.map((sale) => ({
        id: sale.id,
        receiptNo: sale.receiptNo,
        terminalCode: sale.terminal.code,
        occurredAt: sale.occurredAt.toISOString(),
        status: sale.status as 'completed' | 'voided',
        methods: sale.payments.map((payment) => payment.method),
        totalCents: sale.totalCents,
        flags: sale.flags,
      })),
      returns: returns.map((row) => ({
        id: row.id,
        returnNo: row.returnNo,
        receiptNo: row.originalSale.receiptNo,
        terminalCode: row.terminal.code,
        occurredAt: row.occurredAt.toISOString(),
        methods: row.refunds.map((refund) => refund.method),
        refundCents: amounts(row.refunds),
      })),
    };
  }

  /** Midnight to midnight in the store's time zone, which on two days a year is not 24 hours. */
  private async bounds(storeId: string, date: string | undefined): Promise<Day> {
    // Raw SQL: the database knows the time zone rules.
    const [day] = await this.prisma.$queryRaw<Day[]>`
      SELECT to_char(d.day, 'YYYY-MM-DD') AS "date",
             s.timezone,
             d.day::timestamp AT TIME ZONE s.timezone AS "start",
             (d.day + 1)::timestamp AT TIME ZONE s.timezone AS "end"
      FROM stores s
      CROSS JOIN LATERAL (
        SELECT COALESCE(${date ?? null}::date, (now() AT TIME ZONE s.timezone)::date) AS day
      ) d
      WHERE s.id = ${storeId}::uuid`;
    // The signed-in person's store exists: the guard has just read their row.
    return day!;
  }
}
