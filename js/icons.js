// SPDX-License-Identifier: GPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 Martin J. Gallagher

// The few icons the page's own code puts in (DV-044): drawn here, as lines
// in the current text colour, so there is no icon font and nothing to fetch.
// The rest are written straight into index.html.

const svg = (body) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5 7 7M17 17l1.5 1.5M5.5 18.5 7 17M17 7l1.5-1.5"/>'),
  moon: svg('<path d="M19.5 14.6A7.8 7.8 0 1 1 9.4 4.5a6.3 6.3 0 0 0 10.1 10.1z"/>'),
  // A rack seen from the front, and a floor seen from above.
  front: svg('<rect x="6.5" y="3.5" width="11" height="17" rx="1"/><path d="M9.5 7.5h5M9.5 11h5M9.5 14.5h5"/>'),
  plan: svg('<rect x="3.5" y="3.5" width="17" height="17" rx="1"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 3.5v17M14.5 3.5v17"/>'),
};
