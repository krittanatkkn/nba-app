export const SITE = {
  name: 'EvezLun',  // change to your real site name
  tagline: 'Golden State Warriors fan club: schedule, roster, standings & stats',
  homeTitle: 'EvezLun | Warriors fan club hub',   // keep under about 60 characters
  url: 'https://evezlunsgsw.com',
  disclaimer: 'Fan-made site. Not affiliated with the NBA or the Golden State Warriors.',
  credit: 'Game data by Highlightly.',
};

export const TEAM = { id: 43, name: 'Golden State Warriors', short: 'Warriors', abbr: 'GS' };

export const NAV = [
  { href: '/', label: 'Home' },
  { href: '/schedule', label: 'Schedule' },
  { href: '/roster', label: 'Roster' },
  { href: '/standings', label: 'Standings' },
  { href: '/seasons', label: 'Seasons' },
  { href: '/dashboard', label: 'Dashboard' },
];

export const CONTACT = {
  email: '',         // e.g. hello@evezlunsgsw.com (we can set up a free forwarding address later)
  facebookUrl: '',   // your fan-club Facebook page address, starting with https://
};

export const LEGAL = [
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
  { href: '/disclaimer', label: 'Disclaimer' },
  { href: '/privacy', label: 'Privacy' },
];

export interface DashboardPage {
  slug: string;         // used in the web address: lowercase letters, numbers, hyphens
  label: string;        // short text on the tab
  title?: string;       // heading shown above the dashboard (defaults to the label)
  description?: string; // one line under the heading
  embedUrl: string;     // the src="..." address from Looker Studio's embed code
  openUrl: string;      // the normal share link, used by "Trouble viewing?"
  aspect?: string;      // optional: this dashboard's canvas shape, e.g. '16 / 9'
}

export const DASHBOARD: { aspect: string; clickToLoad: boolean; pages: DashboardPage[] } = {
  aspect: '4 / 3',
  clickToLoad: true,
  pages: [
    {
      slug: 'overview',
      label: 'Overview',
      title: 'Season overview',
      description: 'Key numbers for the season at a glance.',
      embedUrl: 'https://datastudio.google.com/embed/reporting/b45fbae3-e63c-4b8a-8e30-19b77df04d33/page/p_3ugrjrc55d',
      openUrl: 'https://datastudio.google.com/reporting/b45fbae3-e63c-4b8a-8e30-19b77df04d33',
    },
    {
      slug: 'shooting',
      label: 'Shooting',
      title: 'Write your title here',
      description: 'One line about what this dashboard shows.',
      embedUrl: 'https://datastudio.google.com/embed/reporting/b45fbae3-e63c-4b8a-8e30-19b77df04d33/page/p_pvoqwunj6d',
      openUrl: 'https://datastudio.google.com/reporting/b45fbae3-e63c-4b8a-8e30-19b77df04d33/page/p_pvoqwunj6d',
    },
    {
      slug: 'rebound',
      label: 'Rebound',
      title: 'Write your title here',
      description: 'One line about what this dashboard shows.',
      embedUrl: 'https://datastudio.google.com/embed/reporting/b45fbae3-e63c-4b8a-8e30-19b77df04d33/page/p_5oddh4gh6d',
      openUrl: 'https://datastudio.google.com/reporting/b45fbae3-e63c-4b8a-8e30-19b77df04d33/page/p_5oddh4gh6d',
    },
    // Copy this block for each new dashboard, then fill it in.
    // Leave it commented out until its links are ready, or visitors will see a dead tab.
    // {
    //   slug: 'players',
    //   label: 'Players',
    //   title: 'Player stats',
    //   description: 'Compare players across the season.',
    //   embedUrl: '',
    //   openUrl: '',
    // },
  ],
};