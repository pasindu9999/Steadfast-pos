/** Automated accessibility checks (task P9-2). */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/**
 * Fails on any serious or critical violation on the page as it is now. Lesser ones are printed, so
 * that they can be looked at.
 */
export async function expectAccessible(page: Page, screen: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  const serious: string[] = [];
  for (const { id, impact, help, nodes } of violations) {
    const found = `${id} (${impact}): ${help} — ${nodes.map((node) => node.target.join(' ')).join(', ')}`;
    if (impact === 'serious' || impact === 'critical') serious.push(found);
    else console.log(`${screen}: ${found}`);
  }
  expect.soft(serious, screen).toEqual([]);
}
