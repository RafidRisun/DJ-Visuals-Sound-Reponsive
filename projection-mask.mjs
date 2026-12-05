export function parseProjectionMask(text) {
  try {
    const mask = JSON.parse(text);
    if (!Array.isArray(mask?.shapes)) return { enabled: false, shapes: [] };
    const shapes = mask.shapes.filter(shape => (shape?.kind === 'reveal' || shape?.kind === 'cutout')
      && Array.isArray(shape.points) && shape.points.length >= 3
      && shape.points.every(point => point
        && [point.x, point.y, point.hx, point.hy].every(Number.isFinite)
        && [point.ix, point.iy].every(value => value === undefined || Number.isFinite(value))
        && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1));
    return { enabled: mask.enabled === true && shapes.length > 0, shapes };
  } catch {
    return { enabled: false, shapes: [] };
  }
}

export function incomingHandle(point) {
  // Older masks stored a single mirrored handle.
  return { x: point.ix ?? -point.hx, y: point.iy ?? -point.hy };
}

export function breakOutgoingHandle(point) {
  const incoming = incomingHandle(point);
  return { ...point, hx: 0, hy: 0, ix: incoming.x, iy: incoming.y };
}

function edgeControls(start, end) {
  const incoming = incomingHandle(end);
  const curved = Boolean(start.hx || start.hy || incoming.x || incoming.y);
  return {
    curved,
    first: { x: start.x + start.hx, y: start.y + start.hy },
    second: { x: end.x + incoming.x, y: end.y + incoming.y },
  };
}

export function traceProjectionPath(path, points, width, height, closed = true) {
  if (!points.length) return path;
  const [first] = points;
  path.moveTo(first.x * width, first.y * height);
  const end = points.length + Number(closed);
  for (let index = 1; index < end; index++) {
    const previous = points[index - 1];
    const next = points[index % points.length];
    const { curved, first, second } = edgeControls(previous, next);
    if (curved) {
      path.bezierCurveTo(
        first.x * width, first.y * height, second.x * width, second.y * height,
        next.x * width, next.y * height,
      );
    } else {
      path.lineTo(next.x * width, next.y * height);
    }
  }
  if (closed) path.closePath();
  return path;
}

function cubic(start, first, second, end, t) {
  const u = 1 - t;
  return u ** 3 * start + 3 * u * u * t * first + 3 * u * t * t * second + t ** 3 * end;
}

function extrema(start, first, second, end) {
  const a = end - start + 3 * (first - second);
  const b = 2 * (start - 2 * first + second);
  const c = first - start;
  if (Math.abs(a) < 1e-9) return Math.abs(b) < 1e-9 ? [] : [-c / b];
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return [];
  const root = Math.sqrt(discriminant);
  return [(-b + root) / (2 * a), (-b - root) / (2 * a)];
}

export function projectionBounds(points) {
  const x = points.map(point => point.x);
  const y = points.map(point => point.y);
  for (const [index, start] of points.entries()) {
    const end = points[(index + 1) % points.length];
    const { curved, first, second } = edgeControls(start, end);
    if (!curved) continue;
    for (const [axis, values] of [['x', x], ['y', y]]) {
      const coordinates = [start[axis], first[axis], second[axis], end[axis]];
      for (const t of extrema(...coordinates)) {
        if (t > 0 && t < 1) values.push(cubic(...coordinates, t));
      }
    }
  }
  return { left: Math.min(...x), top: Math.min(...y), right: Math.max(...x), bottom: Math.max(...y) };
}

export function findProjectionEdge(points, target, width, height) {
  let nearest;
  for (const [index, start] of points.entries()) {
    const end = points[(index + 1) % points.length];
    const { curved, first, second } = edgeControls(start, end);
    const samples = curved ? 24 : 1;
    let previous = start;
    for (let sample = 1; sample <= samples; sample++) {
      const t = sample / samples;
      const next = curved ? {
        x: cubic(start.x, first.x, second.x, end.x, t),
        y: cubic(start.y, first.y, second.y, end.y, t),
      } : end;
      const dx = (next.x - previous.x) * width;
      const dy = (next.y - previous.y) * height;
      const lengthSquared = dx * dx + dy * dy;
      const fraction = lengthSquared ? Math.max(0, Math.min(1,
        ((target.x - previous.x) * width * dx + (target.y - previous.y) * height * dy) / lengthSquared)) : 0;
      const x = previous.x + (next.x - previous.x) * fraction;
      const y = previous.y + (next.y - previous.y) * fraction;
      const distance = Math.hypot((target.x - x) * width, (target.y - y) * height);
      if (!nearest || distance < nearest.distance) nearest = { index, t: (sample - 1 + fraction) / samples, x, y, distance };
      previous = next;
    }
  }
  return nearest;
}

export function curveProjectionEdge(points, index, t, dx, dy) {
  const nextIndex = (index + 1) % points.length;
  const start = points[index];
  const end = points[nextIndex];
  const { curved } = edgeControls(start, end);
  const incomingStart = incomingHandle(start);
  const incomingEnd = incomingHandle(end);
  const location = Math.max(0.12, Math.min(0.88, t));
  // Both controls contribute to the mouse displacement at the grabbed location.
  const weight = 3 * location * (1 - location);
  const lineX = (end.x - start.x) / 3;
  const lineY = (end.y - start.y) / 3;
  const next = points.slice();
  next[index] = {
    ...start,
    ix: incomingStart.x,
    iy: incomingStart.y,
    hx: (curved ? start.hx : lineX) + dx / weight,
    hy: (curved ? start.hy : lineY) + dy / weight,
  };
  next[nextIndex] = {
    ...end,
    ix: (curved ? incomingEnd.x : -lineX) + dx / weight,
    iy: (curved ? incomingEnd.y : -lineY) + dy / weight,
  };
  return next;
}

export function translateProjectionShape(points, dx, dy) {
  const x = points.map(point => point.x);
  const y = points.map(point => point.y);
  const offsetX = Math.max(-Math.min(...x), Math.min(1 - Math.max(...x), dx));
  const offsetY = Math.max(-Math.min(...y), Math.min(1 - Math.max(...y), dy));
  return points.map(point => ({ ...point, x: point.x + offsetX, y: point.y + offsetY }));
}

export function resizeProjectionShape(points, from, to) {
  const scaleX = from.right === from.left ? 1 : (to.right - to.left) / (from.right - from.left);
  const scaleY = from.bottom === from.top ? 1 : (to.bottom - to.top) / (from.bottom - from.top);
  return points.map(point => {
    const incoming = incomingHandle(point);
    return {
      x: to.left + (point.x - from.left) * scaleX,
      y: to.top + (point.y - from.top) * scaleY,
      hx: point.hx * scaleX, hy: point.hy * scaleY,
      ix: incoming.x * scaleX, iy: incoming.y * scaleY,
    };
  });
}

export function rectanglePoints(start, end) {
  return [
    { x: start.x, y: start.y, hx: 0, hy: 0 },
    { x: end.x, y: start.y, hx: 0, hy: 0 },
    { x: end.x, y: end.y, hx: 0, hy: 0 },
    { x: start.x, y: end.y, hx: 0, hy: 0 },
  ];
}
