/** The owner's "count needed" list and its resolution (ARCH §5.2). */
import { Injectable, Logger } from '@nestjs/common';
import {
  type AdminDiscrepanciesResponse,
  MISC_SKU,
  type ResolveDiscrepancyRequest,
  type ResolveDiscrepancyResponse,
} from '@pos/core';
import { v7 as uuidv7 } from 'uuid';
import { z } from 'zod';

import { ApiException } from '../../common/api-exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { AuthenticatedAdmin } from '../admin/admin-auth.guard.js';
import { addStock } from './add-stock.js';

const triggerPayloadSchema = z.object({ receiptNo: z.string() });

@Injectable()
export class DiscrepancyService {
  private readonly logger = new Logger(DiscrepancyService.name);

  constructor(private readonly prisma: PrismaService) {}

  async listOpen(storeId: string): Promise<AdminDiscrepanciesResponse> {
    const open = await this.prisma.stockDiscrepancy.findMany({
      where: { storeId, status: 'open', variant: { sku: { not: MISC_SKU } } },
      orderBy: [{ detectedAt: 'asc' }, { id: 'asc' }],
      include: {
        variant: {
          include: { product: true, inventoryLevels: { where: { storeId } } },
        },
      },
    });
    const triggers = await this.triggers(open.flatMap((row) => row.triggerEventId ?? []));

    return {
      discrepancies: open.map(({ id, variant, onHandAtDetection, detectedAt, triggerEventId }) => ({
        id,
        productId: variant.productId,
        productName: variant.product.name,
        color: variant.color,
        size: variant.size,
        sku: variant.sku,
        onHand: variant.inventoryLevels[0]?.onHand ?? 0,
        onHandAtDetection,
        detectedAt: detectedAt.toISOString(),
        trigger: (triggerEventId && triggers.get(triggerEventId)) || null,
      })),
    };
  }

  /**
   * Sets the stock to what was counted, as an `adjustment` movement, and closes the discrepancy.
   * Nothing is written if the stock is no longer what the count was compared with.
   */
  async resolve(
    { storeId, staffId }: AuthenticatedAdmin,
    id: string,
    { countedQty, onHandSeen, reason, note }: ResolveDiscrepancyRequest,
  ): Promise<ResolveDiscrepancyResponse> {
    const result = await this.prisma.$transaction(async (tx) => {
      const found = await tx.stockDiscrepancy.findFirst({
        where: { id, storeId },
        select: { variantId: true },
      });
      if (!found) throw new ApiException(404, 'NOT_FOUND', 'No such discrepancy');
      const { variantId } = found;

      // Raw SQL for the row locks. The stock row first, as a push does (it changes the level, then
      // opens a discrepancy), so the two take turns and can't deadlock.
      const [level] = await tx.$queryRaw<{ onHand: number }[]>`
        SELECT on_hand AS "onHand" FROM inventory_levels
        WHERE store_id = ${storeId}::uuid AND variant_id = ${variantId}::uuid
        FOR UPDATE`;
      const [row] = await tx.$queryRaw<{ status: string }[]>`
        SELECT status FROM stock_discrepancies WHERE id = ${id}::uuid FOR UPDATE`;

      if (row?.status !== 'open') {
        throw new ApiException(409, 'ALREADY_RESOLVED', 'This discrepancy is already resolved');
      }
      const onHand = level?.onHand ?? 0;
      if (onHand !== onHandSeen) {
        throw new ApiException(409, 'STOCK_CHANGED', 'The stock changed since the count', {
          onHand,
        });
      }

      const resolutionNote = note === null ? reason : `${reason}: ${note}`;
      const adjustment = countedQty - onHand;
      if (adjustment !== 0) {
        await tx.stockMovement.create({
          data: {
            id: uuidv7(),
            storeId,
            variantId,
            delta: adjustment,
            reason: 'adjustment',
            sourceType: 'discrepancy',
            sourceId: id,
            staffId,
            note: resolutionNote,
            occurredAt: new Date(),
          },
        });
        await addStock(tx, storeId, new Map([[variantId, adjustment]]));
      }
      await tx.stockDiscrepancy.update({
        where: { id },
        data: { status: 'resolved', resolvedAt: new Date(), resolvedBy: staffId, resolutionNote },
      });
      return { onHand: countedQty, adjustment };
    });

    this.logger.log({ msg: 'discrepancy resolved', discrepancyId: id, staffId, reason });
    return result;
  }

  /** The receipt and terminal of each event that opened a discrepancy. */
  private async triggers(eventIds: string[]) {
    const events = await this.prisma.syncInbox.findMany({
      where: { eventId: { in: eventIds } },
      select: { eventId: true, payload: true, terminal: { select: { code: true } } },
    });
    return new Map(
      events.flatMap(({ eventId, payload, terminal }) => {
        const parsed = triggerPayloadSchema.safeParse(payload);
        return parsed.success
          ? [[eventId, { receiptNo: parsed.data.receiptNo, terminalCode: terminal.code }] as const]
          : [];
      }),
    );
  }
}
