import { router } from 'expo-router';

import { Icon, IconButton } from '@/components/collector-ui';
import { colors, ds } from '@/design';

export const palette = {
  paper: colors.background,
  ink: colors.ink,
  secondary: colors.faint,
  muted: colors.muted,
  fill: colors.surface,
  selected: colors.selected,
  divider: colors.line,
  danger: colors.negative,
};

const icons = {
  account: 'user',
  artists: 'feather',
  back: 'back',
  chevronRight: 'chevron-right',
  collection: 'collection',
  external: 'external-link',
  logOut: 'log-out',
  options: 'more',
  pokedex: 'book-open',
  priceAlerts: 'bell',
  profile: 'user',
  select: 'chevron-down',
  settings: 'settings',
  statistics: 'bar-chart-2',
  tracking: 'target',
  wishlist: 'heart',
} as const;

export type IconName = keyof typeof icons;

export const dockLinks = [
  {path: '/', name: 'Portfolio', icon: 'portfolio'},
  {path: '/collection', name: 'Collection', icon: 'collection'},
  {path: '/expansions', name: 'Sets', icon: 'sets'},
] as const;

export const menuDestinations = [
  {key: 'wishlist', path: '/more/wishlist', label: 'Wishlist', icon: 'wishlist'},
  {key: 'tracking', path: '/tracking', label: 'Tracking', icon: 'tracking'},
  {key: 'price-alerts', path: '/more/price-alerts', label: 'Price alerts', icon: 'priceAlerts'},
  {key: 'pokedex', path: '/more/pokedex', label: 'Pokédex', icon: 'pokedex'},
  {key: 'artists', path: '/more/artists', label: 'Artists', icon: 'artists'},
  {key: 'statistics', path: '/more/statistics', label: 'Statistics', icon: 'statistics'},
  {key: 'settings', path: '/more/settings', label: 'Settings', icon: 'settings'},
] as const satisfies readonly {key: string; path: string; label: string; icon: IconName}[];

export const destinations = [
  {key: 'collection', path: '/collection', label: 'Collection', icon: 'collection'},
  {key: 'profile', path: '/more/profile', label: 'Profile', icon: 'profile'},
  ...menuDestinations,
] as const satisfies readonly {key: string; path: string; label: string; icon: IconName}[];

type Page = (typeof destinations)[number]['key'];

/** Pages that still need a lot of work. Take a page out once it is finished, its badge goes away everywhere. */
const upcoming: readonly Page[] = ['profile', 'price-alerts', 'tracking', 'pokedex', 'artists', 'statistics', 'settings'];

export const isUpcoming = (page: string) => upcoming.some((key) => key === page);

/** Tracking has an address of its own, so it is part of More without lying under it. */
export function isMorePath(path: string) {
  return path.startsWith('/more/') || menuDestinations.some((item) => item.path === path);
}

export function MoreIcon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  return <Icon name={icons[name]} size={size} color={color} />;
}

export function RoundControl({
  name,
  label,
  onPress,
}: {
  name: IconName;
  label: string;
  onPress: () => void;
}) {
  return <IconButton name={icons[name]} iconSize={ds.icon.xl} label={label} onPress={onPress} />;
}

export function openPage(page: Page) {
  const destination = destinations.find(({key}) => key === page);
  if (destination) router.navigate(destination.path);
}
