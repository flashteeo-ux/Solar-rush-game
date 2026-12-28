const icons = {
  heart: '<path d="M12 21 3.4 12.3C-2 6.1 6.2-1 12 5.4 17.8-1 26 6.1 20.6 12.3Z"/>',
  rocket:
    '<path d="M7 12C11 4 15 2 22 2c0 7-2 11-10 15L7 12Zm1-2-5 1-2 4 7-1m6 2-1 7 4-2 1-5M7 17l-4 4M5 16l-3 2m6 1-2 3"/><circle cx="16" cy="8" r="2"/>',
  shield: '<path d="M12 2 3 6v6q0 6 9 10 9-4 9-10V6Z"/><path d="m8 12 3 3 5-6"/>',
  globe:
    '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20M4 6h16M4 18h16"/>',
  track: '<path d="M5 3 2 21m17-18 3 18M12 3v3m0 4v4m0 4v3"/>',
  star: '<path d="m12 2 3 6.5 7 .8-5.2 4.9 1.5 7-6.3-3.5-6.3 3.5 1.5-7L2 9.3l7-.8z"/>',
  loop: '<path d="M1 19h9c5 0 10-2 10-8a7 7 0 1 0-14 0c0 4 4 8 11 8h6"/>',
  jump: '<path d="m2 18 7-6v6m7 0v-6l6 6M6 9q6-8 12 0" />',
  sound: '<path d="M11 4 5 9H2v6h3l6 5z" fill="currentColor"/><path d="M15 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M11 4 5 9H2v6h3l6 5z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  expand: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  shrink: '<path d="M9 3v6H3m18 0h-6V3m0 18v-6h6M3 15h6v6"/>',
  menu: '<path d="M5 5h4m5 0h6M4 12h9m5 0h2M4 19h2m5 0h9"/><circle cx="11" cy="5" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="9" cy="19" r="2"/>',
  race: '<path d="M3 22 6 3"/><path fill="currentColor" stroke="none" d="M6 3c6-4 10 3 17-1l-2 12c-7 4-10-3-17 1z"/><path fill="var(--flag,#ffdf18)" stroke="none" d="m6 3.8 4-1-.55 3.7-4 1Zm3.45 2.7 4 .85-.63 3.8-4-.85Zm4.6-2.9 4 .75-.65 3.75-3.95-.75Zm3.35 4.5 4.05-1-.6 3.7-4 1ZM9 10.2l-.6 3.4-4 .9.6-3.5Zm3.8 1 4 .8-.51 3.3-4-.8Z"/>',
  car: '<path d="m3 13 3-6q.4-1 1.5-1h9q1 0 1.5 1l3 6 1 1v5H2v-5zM4 12h16M3 9H1m20 0h2M4 20v1m16-1v1M5 15h2m10 0h2"/>',
  game: '<path d="M7 6h10q3 0 4 5l1.1 6c.5 3.4-2 4.5-4.2 2.2L15 16H9l-2.9 3.2C3.8 21.6 1 20 2 16l1-5q1-5 4-5ZM6 11h4M8 9v4m7-1h.1m2.7-2h.1"/>',
  trophy:
    '<path d="M6.5 3h11v5q0 7-5.5 7T6.5 8ZM12 15v5m-4 1h8M6.5 5H2c0 4 1.5 7 5 7m10.5-7H22c0 4-1 7-5 7"/>',
  time: '<circle cx="12" cy="14" r="8"/><path d="M12 10v4l3 1M9 2h6m-3 0v3m6 3 2-2"/>',
  fast: '<path fill="currentColor" stroke="none" d="M1 4h6l6 8-6 8H1l6-8zm10 0h6l6 8-6 8h-6l6-8z"/>',
  next: '<path d="m9 5 7 7-7 7" stroke-width="3"/>',
  prev: '<path d="m15 5-7 7 7 7" stroke-width="3"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="5" stroke-linecap="butt"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 5v2"/>',
  check: '<path d="m4 12 5 5L20 6" stroke-width="3"/>',
  boost: '<path d="M13 2 4 14h7l-1 8 10-13h-7z" fill="currentColor"/>',
  redo: '<path d="M4 10A8 8 0 1 1 6 18M4 4v6h6"/>',
  play: '<path d="M6 4v16l13-8z" fill="currentColor"/>',
  brake: '<path d="m5 4 7 6 7-6M5 13l7 6 7-6" stroke-width="3"/>'
}
export function icon(name) {
  return (
    '<svg aria-hidden="true" class="icon" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    icons[name] +
    '</svg>'
  )
}
