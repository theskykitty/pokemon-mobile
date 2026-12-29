import { formatPrice, variantLabels } from '@/features/collection/data';
import type { Change, CopyDetails } from '@/features/collection/history';
import { dayText } from '@/features/collection/purchase-day';

export const changeIcons: Record<Change['kind'], string> = {add: 'plus', remove: 'minus', edit: 'edit-2', sell: 'tag'};

/** Whole prices without decimals, rows have little room. */
function shortPrice(halere?: number) {
  return halere === undefined ? undefined : formatPrice(halere).replace(',00', '');
}

/** Rounded to whole crowns, for charts and what they add up to. */
export function wholePrice(halere: number) {
  return formatPrice(Math.round(halere / 100) * 100).replace(',00', '');
}

export function wholeDelta(halere: number) {
  const crowns = Math.round(halere / 100);
  return `${crowns < 0 ? '−' : crowns > 0 ? '+' : ''}${wholePrice(Math.abs(halere))}`;
}

function edits(before: CopyDetails, after: CopyDetails) {
  const parts: [string, string][] = [];
  if (before.condition !== after.condition) parts.push([before.condition, after.condition]);
  if (before.variant !== after.variant) parts.push([variantLabels[before.variant], variantLabels[after.variant]]);
  if (before.purchasePriceHalere !== after.purchasePriceHalere) {
    parts.push([shortPrice(before.purchasePriceHalere) ?? 'No price', shortPrice(after.purchasePriceHalere) ?? 'No price']);
  }
  if (before.purchasedOn !== after.purchasedOn) {
    parts.push([before.purchasedOn ? dayText(before.purchasedOn) : 'No date', after.purchasedOn ? dayText(after.purchasedOn) : 'No date']);
  }
  return parts;
}

/** What happened, for the eyes and for a screen reader. */
export function describeChange({kind, quantity, before, after, soldHalere}: Change) {
  const times = quantity > 1 ? `×${quantity}` : undefined;
  const copies = quantity > 1 ? `${quantity} copies` : undefined;
  if (kind === 'edit' && before && after) {
    const parts = edits(before, after);
    return {
      text: [times, ...parts.map((part) => part.join(' → '))].filter(Boolean).join(' · '),
      spoken: ['edited', copies, ...parts.map((part) => part.join(' to '))].filter(Boolean).join(', '),
    };
  }
  const verb = kind === 'add' ? 'Added' : kind === 'sell' ? 'Sold' : 'Removed';
  const price = shortPrice(kind === 'add' ? after?.purchasePriceHalere : kind === 'sell' ? soldHalere : undefined);
  const detail = kind === 'remove' && before ? variantLabels[before.variant] : price;
  return {
    text: [[verb, times].filter(Boolean).join(' '), detail].filter(Boolean).join(' · '),
    spoken: [verb.toLowerCase(), copies, detail && price && quantity > 1 ? `${detail} each` : detail].filter(Boolean).join(', '),
  };
}

const dayFormat = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'long'});
const yearFormat = new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'long', year: 'numeric'});

export function dayLabel(time: number, now = Date.now()) {
  const date = new Date(time);
  const today = new Date(now);
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return (date.getFullYear() === today.getFullYear() ? dayFormat : yearFormat).format(date);
}
