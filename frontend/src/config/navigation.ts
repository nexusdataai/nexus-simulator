/**
 * Single source of truth for product navigation.
 * Used by the sidebar, mobile navigation, breadcrumbs and the command palette.
 * Structure matches Nexus Ontology: menu group → submenu (page) → in-page tabs (?tab=).
 */
import type { IconName } from '@/components/ds/Icon';
import { SIMULATORS } from '@/config/simulators';

export interface NavItem {
  id: string;
  name: string;
  path: string;
  icon: IconName;
  hint?: string;
  match?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Simulator',
    items: [
      { id: 'home', name: 'Home', path: '/', icon: 'home', hint: 'Practice ecosystem overview' },
      {
        id: 'systems',
        name: 'Systems',
        path: '/simulators',
        icon: 'server',
        hint: 'Load, seed and browse each simulated system',
        match: ['/simulators/'],
      },
      {
        id: 'scenarios',
        name: 'Scenarios',
        path: '/scenarios',
        icon: 'route',
        hint: 'Overlay business situations on the data',
      },
    ],
  },
  {
    label: 'Data',
    items: [
      {
        id: 'data',
        name: 'Data Plane',
        path: '/data',
        icon: 'database',
        hint: 'Billing feeds, tables and vendor APIs',
        match: ['/billing', '/tables', '/apis'],
      },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = {
  id: 'settings',
  name: 'Settings',
  path: '/settings',
  icon: 'settings',
  hint: 'Service health and catalog',
};

export const HELP_ITEM: NavItem = {
  id: 'help',
  name: 'Help',
  path: '/help',
  icon: 'help',
  hint: 'How the simulator fits in Nexus',
};

export const ALL_NAV_ITEMS: NavItem[] = [...NAV_GROUPS.flatMap(g => g.items), SETTINGS_ITEM, HELP_ITEM];

/** Phone bottom bar — one entry per major area. */
export const MOBILE_TAB_IDS = ['home', 'systems', 'data', 'scenarios'];

export function isNavItemActive(item: NavItem, pathname: string): boolean {
  if (item.path === '/') return pathname === '/';
  if (pathname === item.path || pathname.startsWith(item.path + '/')) return true;
  return (item.match || []).some(m => pathname === m || pathname.startsWith(m));
}

/** Human labels for ?tab= on tabbed pages. */
export const PAGE_TAB_LABELS: Record<string, Record<string, string>> = {
  '/': { dashboard: 'Dashboard' },
  '/data': {
    billing: 'Billing',
    tables: 'Tables',
    apis: 'Vendor APIs',
  },
  '/simulators': {
    'supply-chain': 'Supply chain',
    telecom: 'Telecom',
    other: 'Other',
  },
  '/scenarios': { library: 'Library' },
  '/settings': {
    service: 'Service',
    catalog: 'Storage',
    appearance: 'Appearance',
  },
};

const LEGACY_DATA_PATHS: Record<string, string> = {
  '/billing': 'billing',
  '/tables': 'tables',
  '/apis': 'apis',
};

export interface Crumb {
  label: string;
  path?: string;
}

function tabLabel(pathname: string, tab: string | null): string | null {
  if (!tab) return null;
  const base = pathname.replace(/\/[^/]+$/, '').replace(/\/$/, '') || pathname;
  const key = pathname.startsWith('/simulators') ? '/simulators' : pathname.split('?')[0];
  const map = PAGE_TAB_LABELS[key] || PAGE_TAB_LABELS[pathname];
  return map?.[tab] || tab;
}

/** Breadcrumb trail: Group / Page / Tab / Sub-page. */
export function getBreadcrumbs(pathname: string, search = ''): Crumb[] {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const tab = params.get('tab');

  if (pathname === '/') {
    return [{ label: 'Simulator' }, { label: 'Home' }];
  }

  if (isNavItemActive(SETTINGS_ITEM, pathname)) {
    const crumbs: Crumb[] = [{ label: 'Simulator' }, { label: 'Settings', path: '/settings' }];
    if (tab && tab !== 'service') crumbs.push({ label: tabLabel('/settings', tab) || tab });
    return crumbs;
  }

  if (isNavItemActive(HELP_ITEM, pathname)) {
    return [{ label: 'Simulator' }, { label: 'Help' }];
  }

  const legacyTab = LEGACY_DATA_PATHS[pathname];
  if (legacyTab) {
    return [
      { label: 'Data' },
      { label: 'Data Plane', path: '/data' },
      { label: PAGE_TAB_LABELS['/data']?.[legacyTab] || legacyTab },
    ];
  }

  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (item.path === '/' || !isNavItemActive(item, pathname)) continue;
      const crumbs: Crumb[] = [{ label: group.label }, { label: item.name, path: item.path }];
      const tabKey = item.path === '/simulators' || pathname.startsWith('/simulators') ? '/simulators' : item.path;
      const tl = tabLabel(tabKey, tab);
      if (tl) crumbs.push({ label: tl });
      const m = pathname.match(/^\/simulators\/([^/]+)/);
      if (m) {
        const sim = SIMULATORS.find(s => s.id === m[1]);
        if (sim) crumbs.push({ label: sim.name });
      }
      return crumbs;
    }
  }

  return [{ label: 'Simulator' }, { label: 'Not found' }];
}

export function getPageTitle(pathname: string, search = ''): string {
  const crumbs = getBreadcrumbs(pathname, search);
  return crumbs[crumbs.length - 1].label;
}