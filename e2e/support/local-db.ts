/** What a till itself has stored, which no screen shows in full. Read straight from IndexedDB. */
import type { Page } from '@playwright/test';

function readAll<Row>(page: Page, table: string): Promise<Row[]> {
  return page.evaluate(
    (name) =>
      new Promise<unknown[]>((resolve, reject) => {
        const failed = () => reject(new Error(`could not read ${name}`));
        const open = indexedDB.open('pos');
        open.onerror = failed;
        open.onsuccess = () => {
          const database = open.result;
          const request = database.transaction(name).objectStore(name).getAll();
          request.onerror = failed;
          request.onsuccess = () => {
            database.close();
            resolve(request.result as unknown[]);
          };
        };
      }),
    table,
  ) as Promise<Row[]>;
}

/**
 * The stock a till believes in: the server's last level plus its own changes that the server has not
 * confirmed (ARCH §4.6).
 */
export async function localStock(page: Page, sku: string): Promise<number> {
  const variants = await readAll<{ id: string; sku: string }>(page, 'variants');
  const variant = variants.find((each) => each.sku === sku);
  if (!variant) throw new Error(`the till has no variant ${sku}`);

  const levels = await readAll<{ variantId: string; serverOnHand: number }>(page, 'inventory');
  const movements = await readAll<{ variantId: string; delta: number; synced: number }>(
    page,
    'stockMovements',
  );
  return movements
    .filter(({ variantId, synced }) => variantId === variant.id && synced === 0)
    .reduce(
      (total, { delta }) => total + delta,
      levels.find(({ variantId }) => variantId === variant.id)?.serverOnHand ?? 0,
    );
}

/** When the till last finished a round of syncing, in milliseconds; 0 if it never has. */
export async function lastSyncedAt(page: Page): Promise<number> {
  const settings = await readAll<{ key: string; value: unknown }>(page, 'settings');
  const value = settings.find(({ key }) => key === 'lastSyncedAt')?.value;
  return typeof value === 'string' ? Date.parse(value) : 0;
}
