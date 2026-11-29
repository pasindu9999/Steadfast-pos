import { describe, expect, it } from 'vitest';

import type { CatalogEntry } from '../catalog/catalog-index';
import {
  addItem,
  type Cart,
  type CartResult,
  EMPTY_CART,
  grantQuantity,
  removeLine,
  setCartDiscount,
  setLineDiscount,
  setQty,
  undoLastScan,
} from './cart';
import { describeCartChange } from './describe-cart-change';

const entry = (variantId: string, displayName: string): CatalogEntry => ({
  variantId,
  productId: 'p1',
  productName: displayName,
  brand: null,
  size: 'M',
  sizeSort: 3,
  color: 'Black',
  sku: `SKU-${variantId}`,
  barcode: null,
  priceCents: 8900,
  displayName,
});

const SHIRT = entry('v1', 'Linen Shirt — Black / M');
const TEE = entry('v2', 'Summer Tee — Navy / L');

function changed(result: CartResult): Cart {
  if ('refused' in result) throw new Error(`refused: ${result.refused}`);
  return result.cart;
}

const add = (cart: Cart, item = SHIRT) => changed(addItem(cart, item));
const idle = (cart: Cart) => ({ ...cart, committing: false });
/** What is said when the cart goes from one state to the other. */
const said = (before: Cart, after: Cart) => describeCartChange(idle(before), idle(after));

const one = add(EMPTY_CART);
const two = add(one);
const both = add(two, TEE);

describe('describeCartChange', () => {
  it('names an item added', () => {
    expect(said(EMPTY_CART, one)).toBe('Added Linen Shirt — Black / M');
    expect(said(two, both)).toBe('Added Summer Tee — Navy / L');
  });

  it('counts an item added again, so that the second scan sounds different', () => {
    expect(said(one, two)).toBe('Added Linen Shirt — Black / M, quantity 2');
  });

  it('gives the quantity after a change that is not a scan', () => {
    expect(said(one, changed(setQty(one, 'v1', 4)))).toBe('Linen Shirt — Black / M, quantity 4');
    expect(said(two, undoLastScan(two))).toBe('Linen Shirt — Black / M, quantity 1');
  });

  it('names a line removed, the last one included', () => {
    expect(said(both, removeLine(both, 'v2'))).toBe('Removed Summer Tee — Navy / L');
    expect(said(one, removeLine(one, 'v1'))).toBe('Removed Linen Shirt — Black / M');
  });

  it('says when a whole sale is cleared', () => {
    expect(said(both, EMPTY_CART)).toBe('Sale cleared');
  });

  it('says how much came back with a resumed sale', () => {
    expect(said(EMPTY_CART, both)).toBe('3 items on the sale');
  });

  it('describes a line discount given and taken away', () => {
    const off = setLineDiscount(one, 'v1', { type: 'percent', value: 10 });

    expect(said(one, off)).toBe('Discount of 10% on Linen Shirt — Black / M');
    expect(said(off, setLineDiscount(off, 'v1', null))).toBe(
      'Discount removed from Linen Shirt — Black / M',
    );
  });

  it('describes a cart discount given and taken away', () => {
    const off = setCartDiscount(one, { type: 'fixed', value: 500 });

    expect(said(one, off)).toBe('Cart discount of $5.00');
    expect(said(off, setCartDiscount(off, null))).toBe('Cart discount removed');
  });

  it('says nothing when a saved sale empties the cart: its receipt or notice says it', () => {
    expect(describeCartChange({ ...both, committing: true }, idle(EMPTY_CART))).toBeNull();
  });

  it('says nothing when only an approval or the saving changes', () => {
    expect(said(one, grantQuantity(one, 'v1', 20))).toBeNull();
    expect(describeCartChange(idle(one), { ...one, committing: true })).toBeNull();
  });
});
