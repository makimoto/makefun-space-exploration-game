export const TAU = Math.PI * 2;
const MONO = 'ui-monospace, Consolas, "Liberation Mono", monospace';
export const SANS = 'system-ui, sans-serif';
export const INK = {
  space: '#080b18', panel: '#101729', border: '#2f3d5b', line: '#232e46',
  white: '#edf3ff', muted: '#9eafcc', faint: '#6f84aa', cyan: '#7fe6ec',
  amber: '#ffc17c', violet: '#ccb8ff', green: '#c6f4a0', red: '#ff9888',
};

export function box(ctx, x, y, width, height, fill, stroke, radius = 8) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

export function ellipse(ctx, x, y, rx, ry = rx, rotation = 0, start = 0, end = TAU) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, start, end);
}

export function dot(ctx, x, y, radius, color) {
  ellipse(ctx, x, y, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

export function trace(ctx, points, close = false) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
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

export function glow(ctx, x, y, radius, center, middle = 'transparent') {
  const paint = ctx.createRadialGradient(x, y, 0, x, y, radius);
  paint.addColorStop(0, center);
  paint.addColorStop(0.42, middle);
  paint.addColorStop(1, 'transparent');
  dot(ctx, x, y, radius, paint);
}

export function font(ctx, { size = 14, face = MONO, weight = 500, tracking = 0 } = {}) {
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

export function wrap(ctx, value, width, options) {
  font(ctx, options);
  const lines = [];
  let row = '';
  for (const word of value.split(/\s+/)) {
    const next = row ? `${row} ${word}` : word;
    if (row && ctx.measureText(next).width > width) {
      lines.push(row);
      row = word;
    } else row = next;
  }
  if (row) lines.push(row);
  return lines;
}

export function diamond(ctx, x, y, radius, color, solid = false) {
  trace(ctx, [[x, y - radius], [x + radius, y], [x, y + radius], [x - radius, y]], true);
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = 1;
  if (solid) ctx.fill();
  else ctx.stroke();
}
