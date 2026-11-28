/** The catalogue as the back office reads and changes it (ARCH §7.1). */
import { Injectable } from '@nestjs/common';
import {
  ADMIN_PAGE_SIZE,
  type AdminCategoriesResponse,
  type AdminProductListQuery,
  type AdminProductListResponse,
  type AdminProductResponse,
  type CreateProductRequest,
  MISC_SKU,
  sizeSortFor,
  type UpdateProductRequest,
  type UpdateVariantRequest,
} from '@pos/core';
import { v7 as uuidv7 } from 'uuid';

import { ApiException } from '../../common/api-exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { AuthenticatedAdmin } from '../admin/admin-auth.guard.js';
import { addStock } from '../inventory/add-stock.js';
import { assertEditable, assertUnused, isUniqueViolation } from './catalogue-rules.js';

/** Everything but the placeholder for unknown items, which is not the back office's to change. */
const OWN_PRODUCTS = {
  variants: { none: { sku: MISC_SKU } },
} satisfies Prisma.ProductWhereInput;

const notFound = (what: string) => new ApiException(404, 'NOT_FOUND', `No such ${what}`);

@Injectable()
export class AdminCatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async categories(): Promise<AdminCategoriesResponse> {
    const categories = await this.prisma.category.findMany({ orderBy: { name: 'asc' } });
    return { categories };
  }

  async list(
    storeId: string,
    { q, archived, page }: AdminProductListQuery,
  ): Promise<AdminProductListResponse> {
    // `%`, `_` and `\` mean something in the LIKE pattern behind `contains`.
    const contains = {
      contains: q.replace(/[\\%_]/g, '\\$&'),
      mode: 'insensitive',
    } satisfies Prisma.StringFilter;
    const where: Prisma.ProductWhereInput = {
      ...OWN_PRODUCTS,
      isActive: !archived,
      ...(q !== '' && {
        OR: [
          { name: contains },
          { variants: { some: { OR: [{ sku: contains }, { barcode: contains }] } } },
        ],
      }),
    };
    const [total, products] = await this.prisma.$transaction([
      this.prisma.product.count({ where }),
      this.prisma.product.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * ADMIN_PAGE_SIZE,
        take: ADMIN_PAGE_SIZE,
        include: {
          category: { select: { name: true } },
          variants: { include: { inventoryLevels: { where: { storeId } } } },
        },
      }),
    ]);

    return {
      products: products.map(({ id, name, brand, isActive, category, variants }) => {
        const prices = variants.filter((v) => v.isActive).map((v) => v.priceCents);
        return {
          id,
          name,
          brand,
          categoryName: category?.name ?? null,
          isActive,
          variantCount: prices.length,
          minPriceCents: prices.length > 0 ? Math.min(...prices) : null,
          maxPriceCents: prices.length > 0 ? Math.max(...prices) : null,
          onHand: variants.reduce((sum, v) => sum + (v.inventoryLevels[0]?.onHand ?? 0), 0),
        };
      }),
      page,
      pageSize: ADMIN_PAGE_SIZE,
      total,
    };
  }

  async product(storeId: string, id: string): Promise<AdminProductResponse> {
    const found = await this.prisma.product.findFirst({
      where: { id, ...OWN_PRODUCTS },
      include: {
        variants: {
          orderBy: [{ color: 'asc' }, { sizeSort: 'asc' }, { sku: 'asc' }],
          include: { inventoryLevels: { where: { storeId } } },
        },
      },
    });
    if (!found) throw notFound('product');

    const { name, brand, categoryId, description, isActive, variants } = found;
    return {
      product: {
        id,
        name,
        brand,
        categoryId,
        description,
        isActive,
        variants: variants.map((v) => ({
          id: v.id,
          sku: v.sku,
          barcode: v.barcode,
          size: v.size,
          sizeSort: v.sizeSort,
          color: v.color,
          priceCents: v.priceCents,
          isActive: v.isActive,
          onHand: v.inventoryLevels[0]?.onHand ?? 0,
        })),
      },
    };
  }

  async create(
    admin: AuthenticatedAdmin,
    { variants, ...product }: CreateProductRequest,
  ): Promise<AdminProductResponse> {
    await this.assertCategory(product.categoryId);
    const skus = variants.map((v) => v.sku);
    const barcodes = variants.flatMap((v) => (v.barcode ? [v.barcode] : []));
    await assertUnused(this.prisma, { skus, barcodes });

    const productId = uuidv7();
    // Sizes the shop invents keep the order they were given in.
    const sizes = [...new Set(variants.map((v) => v.size))];
    const rows = variants.map(({ initialQty, ...variant }) => ({
      initialQty,
      row: {
        ...variant,
        id: uuidv7(),
        productId,
        sizeSort: sizeSortFor(variant.size, sizes.indexOf(variant.size)),
      },
    }));
    const stocked = rows.filter(({ initialQty }) => initialQty > 0);

    try {
      // Well within the 60 s a pull looks back, so no terminal misses these rows (ARCH §4.6).
      await this.prisma.$transaction(
        async (tx) => {
          await tx.product.create({ data: { id: productId, ...product } });
          await tx.productVariant.createMany({ data: rows.map(({ row }) => row) });
          await tx.stockMovement.createMany({
            data: stocked.map(({ row, initialQty }) => ({
              id: uuidv7(),
              storeId: admin.storeId,
              variantId: row.id,
              delta: initialQty,
              reason: 'receive',
              sourceType: 'back_office',
              staffId: admin.staffId,
              note: 'Opening stock',
              occurredAt: new Date(),
            })),
          });
          await addStock(
            tx,
            admin.storeId,
            new Map(stocked.map(({ row, initialQty }) => [row.id, initialQty])),
          );
        },
        { timeout: 20_000 },
      );
    } catch (error) {
      // Someone took a SKU or barcode since the check above: say which.
      if (isUniqueViolation(error)) await assertUnused(this.prisma, { skus, barcodes });
      throw error;
    }
    return this.product(admin.storeId, productId);
  }

  async updateProduct(
    storeId: string,
    id: string,
    changes: UpdateProductRequest,
  ): Promise<AdminProductResponse> {
    const found = await this.prisma.product.findUnique({
      where: { id },
      select: { variants: { select: { sku: true } } },
    });
    if (!found) throw notFound('product');
    assertEditable(found.variants);
    await this.assertCategory(changes.categoryId);

    await this.prisma.product.update({ where: { id }, data: changes });
    return this.product(storeId, id);
  }

  async updateVariant(
    storeId: string,
    id: string,
    changes: UpdateVariantRequest,
  ): Promise<AdminProductResponse> {
    const found = await this.prisma.productVariant.findUnique({
      where: { id },
      select: { sku: true, productId: true },
    });
    if (!found) throw notFound('variant');
    assertEditable([found]);
    const taken = {
      skus: changes.sku ? [changes.sku] : [],
      barcodes: changes.barcode ? [changes.barcode] : [],
      exceptVariantId: id,
    };
    await assertUnused(this.prisma, taken);

    try {
      await this.prisma.productVariant.update({ where: { id }, data: changes });
    } catch (error) {
      if (isUniqueViolation(error)) await assertUnused(this.prisma, taken);
      throw error;
    }
    return this.product(storeId, found.productId);
  }

  private async assertCategory(categoryId: string | null | undefined): Promise<void> {
    if (!categoryId) return;
    if ((await this.prisma.category.count({ where: { id: categoryId } })) === 0) {
      throw new ApiException(400, 'VALIDATION_FAILED', 'categoryId: no such category');
    }
  }
}
