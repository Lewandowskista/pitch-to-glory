/**
 * Career navigation (Phase 3.1, regrouped in release 1.0 X4): five groups of pages. The sidebar (desktop) and the bottom
 * bar (phones) move between groups; each career page opens with its group's page tabs, always
 * in the same place. Pure data, shared by the shell and the career screens.
 */
import type { IconName } from '../../ui/Icon';
import { navigationText as n } from '../../i18n/navigation';

export type CareerGroupId = 'home' | 'player' | 'story' | 'club' | 'more';
export interface CareerPageLink {
  path: string;
  label: string;
}
export interface CareerGroup {
  id: CareerGroupId;
  label: string;
  icon: IconName;
  pages: CareerPageLink[];
}

const page = (path: string): CareerPageLink => ({ path, label: n.pages[path]! });

/**
 * Five stable groups (release 1.0, X4): Home, Player, Story, Club and More. Phones show the
 * first four in the tab bar and More as a sheet; the sidebar lists all five.
 */
export const CAREER_GROUPS: readonly CareerGroup[] = [
  {
    id: 'home',
    label: n.groups.home,
    icon: 'overview',
    pages: [page('/career'), page('/career/calendar')],
  },
  {
    id: 'player',
    label: n.groups.player,
    icon: 'player',
    pages: [
      page('/career/profile'),
      page('/career/skills'),
      page('/career/training'),
      page('/career/wardrobe'),
      page('/career/rival'),
    ],
  },
  {
    id: 'story',
    label: n.groups.story,
    icon: 'history',
    pages: [
      page('/career/inbox'),
      page('/career/media'),
      page('/career/chronicle'),
      page('/career/moments'),
      page('/career/trophies'),
    ],
  },
  {
    id: 'club',
    label: n.groups.club,
    icon: 'club',
    pages: [
      page('/career/club'),
      page('/career/transfers'),
      page('/career/agent'),
      page('/career/national'),
    ],
  },
  {
    id: 'more',
    label: n.groups.more,
    icon: 'life',
    pages: [page('/career/lifestyle'), page('/career/legacy')],
  },
];

/** The group a career page belongs to, if any (the wizard belongs to none). */
export function careerGroupOf(pathname: string): CareerGroup | undefined {
  const path = pathname.replace(/\/+$/, '') || '/';
  return CAREER_GROUPS.find((group) => group.pages.some((page) => page.path === path));
}
/** Where a group opens: its first page. */
export const groupHome = (group: CareerGroup) => group.pages[0]!.path;
