import { Injectable } from '@nestjs/common';
import type { ReceiveStockRequest, ReceiveStockResponse } from '@pos/core';

import { ApiException } from '../../common/api-exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { AuthenticatedAdmin } from '../admin/admin-auth.guard.js';
import { assertEditable } from '../catalog/catalogue-rules.js';
import { addStock } from './add-stock.js';

@Injectable()
export class ReceiveStockService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * A delivery, as `receive` movements (ARCH §7.1). Each line has the client's own id, so a request
   * sent again, after a lost answer, adds nothing.
   */
  async receive(
    { storeId, staffId }: AuthenticatedAdmin,
    { lines, note }: ReceiveStockRequest,
  ): Promise<ReceiveStockResponse> {
    const variantIds = [...new Set(lines.map((line) => line.variantId))];
    const movementIds = lines.map((line) => line.movementId);

    return this.prisma.$transaction(
      async (tx) => {
        const variants = await tx.productVariant.findMany({
          where: { id: { in: variantIds } },
          select: { sku: true },
        });
        if (variants.length < variantIds.length) {
          throw new ApiException(404, 'NOT_FOUND', 'No such variant');
        }
        assertEditable(variants);

        // `skipDuplicates` waits for a copy of this request that is still committing, then skips.
        const added = await tx.stockMovement.createManyAndReturn({
          data: lines.map(({ movementId, variantId, qty }) => ({
            id: movementId,
            storeId,
            variantId,
            delta: qty,
            reason: 'receive',
            sourceType: 'back_office',
            staffId,
            note,
            occurredAt: new Date(),
          })),
          skipDuplicates: true,
          select: { variantId: true, delta: true },
        });

        const stored = await tx.stockMovement.findMany({
          where: { id: { in: movementIds }, storeId, reason: 'receive' },
          select: { id: true, variantId: true, delta: true },
        });
        const byId = new Map(stored.map((movement) => [movement.id, movement]));
        const matches = lines.every((line) => {
          const movement = byId.get(line.movementId);
          return movement?.variantId === line.variantId && movement.delta === line.qty;
        });
        // Throwing undoes the lines just added.
        if (!matches) {
          throw new ApiException(
            409,
            'DUPLICATE_ID',
            'This delivery was already recorded with other quantities',
          );
        }

        const deltas = new Map<string, number>();
        for (const { variantId, delta } of added) {
          deltas.set(variantId, (deltas.get(variantId) ?? 0) + delta);
        }
        await addStock(tx, storeId, deltas);
        const inventory = await tx.inventoryLevel.findMany({
          where: { storeId, variantId: { in: variantIds } },
          select: { variantId: true, onHand: true },
          orderBy: { variantId: 'asc' },
        });
        return { added: added.length, inventory };
      },
      { timeout: 20_000 },
    );
  }
}
