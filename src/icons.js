const paths = {
  wheel:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="m3.5 9 6.4 2.5m10.6-2.5-6.4 2.5M12 14v7"/>',
  car: '<path d="M3 15v-4l2-1 2.2-4h8.7l3.1 4 2 1v4h-2M6 15H4m4 0h8M5 10h13"/><circle cx="6.8" cy="15.2" r="1.9"/><circle cx="17.7" cy="15.2" r="1.9"/>',
  route:
    '<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M5 16v-5a4 4 0 0 1 8 0v2a3 3 0 0 0 6 0V8"/>',
  flag: '<path d="M5 21V4m0 0c4-3 8 3 14 0v10c-6 3-10-3-14 0"/><path d="M9.5 4.5v9m4.5-8v9M5 9c5-2 9 3 14 0"/>',
  star: '<path d="m12 2.5 2.9 6.1 6.7.9-4.9 4.8 1.2 6.6-5.9-3.1-5.9 3.1 1.2-6.6-4.9-4.8 6.7-.9z"/>',
  trophy:
    '<path d="M7 3h10v5c0 5-2 7-5 7s-5-2-5-7zM7 5H3v2c0 3 2 5 5 5m9-7h4v2c0 3-2 5-5 5m-4 3v4m-4 2h8m-6-2h4"/>',
  token:
    '<path d="m12 2 8.7 5v10L12 22l-8.7-5V7z"/><path d="m14.8 7.6-4.3-.1-1.5 4.2h5.8l-1.5 4.6-4.6-.1"/>',
  sound:
    '<path d="M3 9h4l5-4v14l-5-4H3zM15.5 8a6 6 0 0 1 0 8m2.9-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zm13 .5 5 5m0-5-5 5"/>',
  settings:
    '<path d="m9.7 3 .6-1h3.4l.6 2 2.2.9 1.9-.8 2.3 2.6-1 1.8.6 2.2 1.7 1.1-.5 3.4-2.1.6-1.4 1.8.1 2.1-3.1 1.6-1.7-1.4-2.3.1-1.5 1.4-3.1-1.6.1-2.2-1.4-1.7-2.1-.7-.5-3.4 1.8-1.2.5-2.1-1-1.9 2.4-2.5 1.9.8 2.1-1z"/><circle cx="12" cy="12" r="3.25"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  upRight: '<path d="M6 18 18 6M6 6h12v12"/>',
  chev: '<path d="m9 5 7 7-7 7"/>',
  left: '<path d="m15 5-7 7 7 7"/>',
  enter: '<path d="M20 5v8H5m4-4-4 4 4 4"/>',
  play: '<path d="m6.5 3.8 14 8.2-14 8.2z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M7 5h3v14H7zm7 0h3v14h-3z" fill="currentColor"/>',
  target:
    '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/><circle cx="12" cy="12" r="3.3"/>',
  shield:
    '<path d="m12 2 8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5z"/><path d="m8.4 11.8 2.3 2.3 4.9-5"/>',
  clock:
    '<circle cx="12" cy="13.4" r="7.8"/><path d="M12 9v4.5l2.8 1.8M9 2h6m-3 0v3.2m6.2 1.5 1.5-1.6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="1.8"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-10v1"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.8 2.8 0 1 1 4.1 2.5c-1.1.7-1.5 1-1.5 2.5m0 2.6v.4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  repeat: '<path d="M3 10a9 9 0 1 1 1.5 8M3 3v7h7"/>',
  cam: '<rect x="2.5" y="6" width="19" height="14" rx="2"/><path d="m7 6 2-3h6l2 3"/><circle cx="12" cy="13" r="3.4"/>',
  full: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/>',
  save: '<path d="M4 3h13l4 4v14H3V3zm3 0v6h9V3M7 21v-8h10v8"/>',
  garage:
    '<path d="m2 10 10-7 10 7M4 9v12h16V9M7 21V11h10v10m-10-7h10m-10 3h10"/>',
  up: '<path d="m5 14 7-7 7 7"/>',
  down: '<path d="m5 10 7 7 7-7"/>',
  brake:
    '<circle cx="12" cy="12" r="7.4"/><path d="M12 8v5m0 2.5v.5M3 5a12 12 0 0 0 0 14M21 5a12 12 0 0 1 0 14"/>',
  music:
    '<path d="M9 18V5l11-2v12M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2.4"/><ellipse cx="17" cy="15" rx="3" ry="2.4"/>',
  home: '<path d="m2 10 10-8 10 8m-2-1v12H4V9m5 12v-8h6v8"/>',
  cone: '<path d="m10.4 3-6 15h15l-6-15zM3 18h18v3H3zm5-8h8m-9 4h10"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h1m2 0h1m2 0h1m2 0h1m2 0h1M5 12h1m2 0h1m2 0h1m2 0h1m2 0h1M7 15h10"/>',
};
export const icon = (name, size = 20, cl = "") =>
  `<svg class="icon ${cl}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ""}</svg>`;
export const logo = `<svg class="logo-symbol" viewBox="0 0 43 32" aria-hidden="true"><path d="M2 29 16 3h9L11 29zm13 0L29 3h12l-5 9H30l-3 5h7l-5 8h-7l-2 4z" fill="currentColor"/></svg>`;
export const blueprint = `<svg class="blueprint" viewBox="0 0 150 90" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1.3"><path d="m14 55 6-12 9-4 20-2 17-16 29 1 18 14 15 3 7 9 1 10-7 4-2 1h-8a12 12 0 0 0-23 0H48a12 12 0 0 0-24 0l-10-3z"/><path d="m52 37 16-13 12 1-1 13-27-1zm32-12 10 .5 14 12-25 .4zm-65 22 12-1-3 5-11 1zm83-8-2 6 4 7m-50-12-6 16 43 1 6-17M61 43h8m61 1 5 3m-6-15h11v3h-11zM18 58h7m109-4h-9"/><circle cx="36" cy="61" r="8.3"/><circle cx="108" cy="61" r="8.3"/><circle cx="36" cy="61" r="4.3"/><circle cx="108" cy="61" r="4.3"/></g><g stroke="currentColor" opacity=".45" stroke-width=".7"><path d="M11 76h126M11 72v8m126-8v8M9 20h52m45 0h33M11 18v48m127-48v48" stroke-dasharray="2 3"/></g></svg>`;
