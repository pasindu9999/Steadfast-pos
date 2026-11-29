import { describe, expect, it } from 'vitest';

import { buildVariantMatrix, sizeSortFor, suggestSku } from './catalogue.js';
import { SKU_MAX_LENGTH } from './contracts/events.js';

describe('sizeSortFor', () => {
  it('orders the garment sizes the way the seed does', () => {
    expect(['XS', 'S', 'M', 'L', 'XL'].map((size) => sizeSortFor(size))).toEqual([1, 2, 3, 4, 5]);
    expect(sizeSortFor('One Size')).toBe(0);
  });

  it('reads a size without regard to case or spaces', () => {
    expect(sizeSortFor(' xl ')).toBe(5);
    expect(sizeSortFor('one  size')).toBe(0);
  });

  it('puts the larger letter sizes after XL', () => {
    expect(sizeSortFor('XXL')).toBeGreaterThan(sizeSortFor('XL'));
    expect(sizeSortFor('3XL')).toBeGreaterThan(sizeSortFor('XXL'));
    expect(sizeSortFor('XXS')).toBeLessThan(sizeSortFor('XS'));
  });

  it('orders number sizes by their value', () => {
    const sizes = ['34', '8', '10', '32'];

    expect(sizes.sort((a, b) => sizeSortFor(a) - sizeSortFor(b))).toEqual(['8', '10', '32', '34']);
  });

  it('keeps unknown sizes in the order given, after the known ones', () => {
    expect(sizeSortFor('Tall', 0)).toBeGreaterThan(sizeSortFor('5000'));
    expect(sizeSortFor('Petite', 1)).toBeGreaterThan(sizeSortFor('Tall', 0));
  });

  it('stays within the database column', () => {
    expect(sizeSortFor('99999999999999999999')).toBeLessThanOrEqual(2_147_483_647);
  });
});

describe('suggestSku', () => {
  it('joins short codes of the name, colour and size', () => {
    expect(suggestSku('Linen Overshirt', 'Black', 'M')).toBe('LINOVE-BLA-M');
    expect(suggestSku('Tee', 'Navy', 'XL')).toBe('TEE-NAV-XL');
  });

  it('shortens "One Size" to OS', () => {
    expect(suggestSku('Straw Hat', 'Natural', 'One Size')).toBe('STRHAT-NAT-OS');
  });

  it('drops accents, punctuation and spaces', () => {
    expect(suggestSku('Crème — Top!', 'Off White', '10 / 12')).toBe('CRETOP-OFF-1012');
  });

  it('still makes a code from text with no letters or digits', () => {
    expect(suggestSku('***', '***', '***')).toBe('ITEM-X-X');
  });

  it('never exceeds the SKU limit', () => {
    expect(
      suggestSku('A'.repeat(200), 'B'.repeat(200), '9'.repeat(200)).length,
    ).toBeLessThanOrEqual(SKU_MAX_LENGTH);
  });
});

describe('buildVariantMatrix', () => {
  it('makes one variant for every colour and size, sizes in wearing order', () => {
    const rows = buildVariantMatrix({
      name: 'Linen Shirt',
      colours: ['Black', 'White'],
      sizes: ['L', 'S', 'M'],
    });

    expect(rows.map((row) => `${row.color} ${row.size} ${row.sizeSort}`)).toEqual([
      'Black S 2',
      'Black M 3',
      'Black L 4',
      'White S 2',
      'White M 3',
      'White L 4',
    ]);
    expect(rows[0]!.sku).toBe('LINSHI-BLA-S');
  });

  it('ignores blanks and repeats, whatever their case', () => {
    const rows = buildVariantMatrix({
      name: 'Tee',
      colours: [' Black ', 'black', ''],
      sizes: ['M', 'm', '  '],
    });

    expect(rows).toEqual([{ color: 'Black', size: 'M', sizeSort: 3, sku: 'TEE-BLA-M' }]);
  });

  it('numbers SKUs that would otherwise repeat', () => {
    const rows = buildVariantMatrix({
      name: 'Tee',
      colours: ['Blue', 'Blush', 'Bluebell'],
      sizes: ['M'],
    });

    expect(rows.map((row) => row.sku)).toEqual(['TEE-BLU-M', 'TEE-BLU-M-2', 'TEE-BLU-M-3']);
  });

  it('keeps numbered SKUs within the limit', () => {
    const long = '1'.repeat(100);
    const rows = buildVariantMatrix({
      name: 'A'.repeat(100),
      colours: ['Blue', 'Blush'],
      sizes: [long],
    });

    expect(new Set(rows.map((row) => row.sku)).size).toBe(2);
    expect(rows.every((row) => row.sku.length <= SKU_MAX_LENGTH)).toBe(true);
  });

  it('is empty without a colour or a size', () => {
    expect(buildVariantMatrix({ name: 'Tee', colours: [], sizes: ['M'] })).toEqual([]);
    expect(buildVariantMatrix({ name: 'Tee', colours: ['Black'], sizes: [] })).toEqual([]);
  });
});
