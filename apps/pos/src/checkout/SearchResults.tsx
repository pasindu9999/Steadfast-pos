import { formatAUD } from '@pos/core';

import type { CatalogEntry } from '../catalog/catalog-index';
import { VariantName } from '../ui/VariantName';
import { optionId } from './option-id';

interface SearchResultsProps {
  id: string;
  results: readonly CatalogEntry[];
  highlighted: number | null;
  onPick: (entry: CatalogEntry) => void;
}

/** Laid over the cart, so that typing moves nothing on the screen. */
export function SearchResults({ id, results, highlighted, onPick }: SearchResultsProps) {
  return (
    <ul
      id={id}
      role="listbox"
      aria-label="Matches"
      className="absolute inset-x-0 top-full z-[3] mt-1 divide-y divide-slate-300 overflow-hidden rounded-lg border-2 border-slate-700 bg-white shadow-xl"
    >
      {results.map((entry, index) => (
        <li
          key={entry.variantId}
          id={optionId(index)}
          role="option"
          aria-selected={index === highlighted}
          // Keeps the focus in the search box.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPick(entry)}
          className="group flex min-h-12 cursor-pointer items-center gap-3 px-3 py-1 hover:bg-slate-100 aria-selected:bg-blue-800 aria-selected:text-white"
        >
          <span className="font-semibold">
            <VariantName name={entry.displayName} variant={entry} />
          </span>
          <span className="text-sm text-slate-600 group-aria-selected:text-white">{entry.sku}</span>
          <span className="ml-auto text-lg font-semibold tabular-nums">
            {formatAUD(entry.priceCents)}
          </span>
        </li>
      ))}
    </ul>
  );
}
