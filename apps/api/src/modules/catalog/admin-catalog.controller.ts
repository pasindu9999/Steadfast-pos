import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import {
  type AdminProductListQuery,
  adminProductListQuerySchema,
  type CreateProductRequest,
  createProductRequestSchema,
  type UpdateProductRequest,
  updateProductRequestSchema,
  type UpdateVariantRequest,
  updateVariantRequestSchema,
  uuidSchema,
} from '@pos/core';

import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { AdminAuthGuard, type AuthenticatedAdmin } from '../admin/admin-auth.guard.js';
import { CurrentAdmin } from '../admin/current-admin.decorator.js';
import { AdminCatalogService } from './admin-catalog.service.js';

const id = new ZodValidationPipe(uuidSchema);

@Controller('admin')
@UseGuards(AdminAuthGuard)
export class AdminCatalogController {
  constructor(private readonly catalog: AdminCatalogService) {}

  @Get('categories')
  categories() {
    return this.catalog.categories();
  }

  @Get('products')
  list(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query(new ZodValidationPipe(adminProductListQuerySchema)) query: AdminProductListQuery,
  ) {
    return this.catalog.list(admin.storeId, query);
  }

  @Get('products/:id')
  product(@CurrentAdmin() admin: AuthenticatedAdmin, @Param('id', id) productId: string) {
    return this.catalog.product(admin.storeId, productId);
  }

  @Post('products')
  create(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body(new ZodValidationPipe(createProductRequestSchema)) body: CreateProductRequest,
  ) {
    return this.catalog.create(admin, body);
  }

  @Patch('products/:id')
  updateProduct(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', id) productId: string,
    @Body(new ZodValidationPipe(updateProductRequestSchema)) body: UpdateProductRequest,
  ) {
    return this.catalog.updateProduct(admin.storeId, productId, body);
  }

  @Patch('variants/:id')
  updateVariant(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', id) variantId: string,
    @Body(new ZodValidationPipe(updateVariantRequestSchema)) body: UpdateVariantRequest,
  ) {
    return this.catalog.updateVariant(admin.storeId, variantId, body);
  }
}
