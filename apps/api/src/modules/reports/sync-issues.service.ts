import { Injectable } from '@nestjs/common';
import { type AdminSyncIssuesResponse, MAX_SYNC_ISSUES } from '@pos/core';
import { z } from 'zod';

import { PrismaService } from '../../database/prisma.service.js';

// A rejected payload may be anything, so each number is read on its own and only if it looks sound.
const documentNo = z.string().min(1).max(40).optional().catch(undefined);
const payloadSchema = z.object({ returnNo: documentNo, receiptNo: documentNo });

@Injectable()
export class SyncIssuesService {
  constructor(private readonly prisma: PrismaService) {}

  /** The store's parked and rejected events (ARCH §4.4). Payloads never leave the server. */
  async list(storeId: string): Promise<AdminSyncIssuesResponse> {
    const where = { status: { in: ['parked', 'rejected'] }, terminal: { storeId } };
    const [total, events] = await this.prisma.$transaction([
      this.prisma.syncInbox.count({ where }),
      this.prisma.syncInbox.findMany({
        where,
        orderBy: [{ receivedAt: 'desc' }, { seq: 'desc' }],
        take: MAX_SYNC_ISSUES,
        include: { terminal: { select: { code: true } } },
      }),
    ]);

    return {
      total,
      issues: events.map((event) => {
        const payload = payloadSchema.safeParse(event.payload).data;
        return {
          eventId: event.eventId,
          terminalCode: event.terminal.code,
          seq: Number(event.seq),
          type: event.type,
          status: event.status as 'parked' | 'rejected',
          // Stored as `CODE: message`; the message may quote the payload.
          errorCode: event.error?.split(':')[0] ?? null,
          documentNo: payload?.returnNo ?? payload?.receiptNo ?? null,
          occurredAt: event.occurredAt.toISOString(),
          receivedAt: event.receivedAt.toISOString(),
        };
      }),
    };
  }
}
