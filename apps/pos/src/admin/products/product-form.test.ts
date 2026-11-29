import { describe, expect, it } from 'vitest';

import { EMPTY_FORM, formRows, type ProductForm, toCreateRequest } from './product-form';

const form = (fields: Partial<ProductForm> = {}): ProductForm => ({
  ...EMPTY_FORM,
  name: 'Linen Shirt',
  colours: 'Black, White',
  sizes: 'M, L',
  price: '89.00',
  openingQty: '2',
  ...fields,
});

const problem = (fields: Partial<ProductForm>) => {
  const result = toCreateRequest(form(fields));
  expect(result.ok).toBe(false);
  return result.ok ? '' : result.problem;
};

describe('formRows', () => {
  it('has no rows until there is a colour and a size', () => {
    expect(formRows(EMPTY_FORM)).toEqual([]);
  });

  it('starts every variant at the shared price and quantity', () => {
    const rows = formRows(form());

    expect(rows.map((row) => row.label)).toEqual([
      'Black / M',
      'Black / L',
      'White / M',
      'White / L',
    ]);
    expect(rows[0]).toMatchObject({
      sku: 'LINSHI-BLA-M',
      barcode: '',
      price: '89.00',
      qty: '2',
    });
  });

  it('keeps what was typed for a variant while others come and go', () => {
    const edits = { [formRows(form())[1]!.key]: { sku: 'MINE', price: '99' } };

    const rows = formRows(form({ sizes: 'S, M, L', edits }));

    expect(rows.find((row) => row.label === 'Black / L')).toMatchObject({
      sku: 'MINE',
      price: '99',
      qty: '2',
    });
  });

  it('suggests SKUs from the name until one is typed', () => {
    expect(formRows(form({ name: 'Summer Tee' }))[0]!.sku).toBe('SUMTEE-BLA-M');
  });
});

describe('toCreateRequest', () => {
  it('turns the form into a request, with money in cents', () => {
    const base = form({ colours: 'Black', sizes: 'M', brand: '  ', description: 'Soft' });
    const key = formRows(base)[0]!.key;

    const result = toCreateRequest({
      ...base,
      edits: { [key]: { barcode: '2000000000015', sku: 'lin-1', qty: '0' } },
    });

    expect(result).toEqual({
      ok: true,
      request: {
        name: 'Linen Shirt',
        brand: null,
        categoryId: null,
        description: 'Soft',
        variants: [
          {
            sku: 'LIN-1',
            barcode: '2000000000015',
            size: 'M',
            color: 'Black',
            priceCents: 8900,
            initialQty: 0,
          },
        ],
      },
    });
  });

  it('reads a blank quantity as none', () => {
    const result = toCreateRequest(form({ openingQty: '' }));

    expect(result.ok && result.request.variants[0]!.initialQty).toBe(0);
  });

  it.each<[string, Partial<ProductForm>, RegExp]>([
    ['no name', { name: ' ' }, /product name/i],
    ['no colours', { colours: '' }, /colour and one size/i],
    ['no sizes', { sizes: ' , ' }, /colour and one size/i],
    ['no price', { price: '' }, /Black \/ M.*price/],
    ['a price that is not money', { price: 'abc' }, /Black \/ M.*price/],
    ['a fraction of a unit', { openingQty: '1.5' }, /Black \/ M.*quantity/],
    ['a negative quantity', { openingQty: '-1' }, /Black \/ M.*quantity/],
    ['an absurd quantity', { openingQty: '100001' }, /Black \/ M.*quantity/],
    ['a colour that is too long', { colours: 'c'.repeat(41) }, /colour/i],
    [
      'too many variants',
      { sizes: Array.from({ length: 101 }, (_, i) => `${i}`).join(',') },
      /200/,
    ],
  ])('explains %s', (_, fields, message) => {
    expect(problem(fields)).toMatch(message);
  });

  it('names the variant whose SKU has a space', () => {
    const key = formRows(form())[2]!.key;

    expect(problem({ edits: { [key]: { sku: 'A B' } } })).toMatch(/White \/ M.*SKU/);
  });

  it('catches two variants with one SKU', () => {
    const [first, second] = formRows(form());

    expect(problem({ edits: { [first!.key]: { sku: 'X' }, [second!.key]: { sku: 'x' } } })).toMatch(
      /share a SKU/,
    );
  });
});
