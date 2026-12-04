// canvas.js — the shared drawing kit for Kestrel Drift.
// Every module paints through these helpers so the whole chart speaks one
// visual language: same inks, same mono/sans pairing, same rounded panels.
// Nothing here knows about the game; it only knows about the 2D context.

export const TAU = Math.PI * 2;

const MONO_STACK = 'ui-monospace, Consolas, "Liberation Mono", monospace';
export const SANS = 'system-ui, sans-serif';

// The expedition palette. `space` is the page void, `panel` the instrument
// glass, and the accent inks double as the survey-trait colours' neighbours.
export const INK = {
  space: '#080b18',
  panel: '#101729',
  border: '#2f3d5b',
  line: '#232e46',
  white: '#edf3ff',
  muted: '#9eafcc',
  faint: '#6f84aa',
  cyan: '#7fe6ec',
  amber: '#ffc17c',
  violet: '#ccb8ff',
  green: '#c6f4a0',
  red: '#ff9888',
};

// Rounded-rectangle path, traced by hand (arcs at the corners) so the panel
// look does not depend on the newer roundRect API being present.
export function box(ctx, x, y, width, height, fill, stroke, radius = 8) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.arcTo(x + width, y, x + width, y + r, r);
  ctx.lineTo(x + width, y + height - r);
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r);
  ctx.lineTo(x + r, y + height);
  ctx.arcTo(x, y + height, x, y + height - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

// Begin an elliptical path; callers fill or stroke it themselves.
export function ellipse(ctx, x, y, rx, ry = rx, rotation = 0, start = 0, end = TAU) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, start, end);
}

export function dot(ctx, x, y, radius, color) {
  ellipse(ctx, x, y, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

// Polyline through a list of [x, y] points, optionally closed into a ring.
export function trace(ctx, points, close = false) {
  const [[firstX, firstY], ...rest] = points;
  ctx.beginPath();
  ctx.moveTo(firstX, firstY);
  for (const [px, py] of rest) ctx.lineTo(px, py);
  if (close) ctx.closePath();
}

export function line(ctx, points, color, width = 1) {
  trace(ctx, points);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

export function polygon(ctx, points, color) {
  trace(ctx, points, true);
  ctx.fillStyle = color;
  ctx.fill();
}

// Soft radial halo that fades through an optional mid colour to nothing.
export function glow(ctx, x, y, radius, center, middle = 'transparent') {
  const paint = ctx.createRadialGradient(x, y, 0, x, y, radius);
  paint.addColorStop(0, center);
  paint.addColorStop(0.42, middle);
  paint.addColorStop(1, 'transparent');
  dot(ctx, x, y, radius, paint);
}

// Apply a font shorthand. Tracking goes through letterSpacing, which the
// canvas honours in Chromium; elsewhere it is silently ignored.
export function font(ctx, { size = 14, face = MONO_STACK, weight = 500, tracking = 0 } = {}) {
  ctx.font = `${weight} ${size}px ${face}`;
  ctx.letterSpacing = `${tracking}px`;
}

export function text(ctx, value, x, y, options = {}) {
  font(ctx, options);
  ctx.textAlign = options.align ?? 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = options.color ?? INK.white;
  ctx.fillText(value, x, y);
}

// Greedy word wrap against the current font settings; returns the row texts.
export function wrap(ctx, value, width, options) {
  font(ctx, options);
  const rows = [];
  let row = '';
  for (const word of value.split(/\s+/)) {
    const candidate = row === '' ? word : `${row} ${word}`;
    if (row !== '' && ctx.measureText(candidate).width > width) {
      rows.push(row);
      row = word;
    } else {
      row = candidate;
    }
  }
  if (row !== '') rows.push(row);
  return rows;
}

// Small rotated square used as the survey marker glyph across the chart.
export function diamond(ctx, x, y, radius, color, solid = false) {
  trace(ctx, [[x, y - radius], [x + radius, y], [x, y + radius], [x - radius, y]], true);
  ctx.lineWidth = 1;
  if (solid) {
    ctx.fillStyle = color;
    ctx.fill();
  } else {
    ctx.strokeStyle = color;
    ctx.stroke();
  }
}
