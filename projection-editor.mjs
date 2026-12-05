import {
  breakOutgoingHandle, curveProjectionEdge, findProjectionEdge, incomingHandle, parseProjectionMask,
  projectionBounds, rectanglePoints, resizeProjectionShape, traceProjectionPath, translateProjectionShape,
} from './projection-mask.mjs';

const storageKey = 'disco.projection-mask.v1';
const colors = { reveal: '#bef896', cutout: '#ffa790' };
const clamp = value => Math.min(1, Math.max(0, value));
const resizeHandles = [
  [-1, -1, 'nwse-resize'], [0, -1, 'ns-resize'], [1, -1, 'nesw-resize'],
  [-1, 0, 'ew-resize'], [1, 0, 'ew-resize'],
  [-1, 1, 'nesw-resize'], [0, 1, 'ns-resize'], [1, 1, 'nwse-resize'],
];

function handlePosition(bounds, column, row) {
  return {
    x: bounds.left + (bounds.right - bounds.left) * (column + 1) / 2,
    y: bounds.top + (bounds.bottom - bounds.top) * (row + 1) / 2,
  };
}

function loadMask() {
  try {
    return parseProjectionMask(localStorage.getItem(storageKey));
  } catch {
    return parseProjectionMask(null);
  }
}

export function createProjectionEditor(onModeChange) {
  const canvas = document.querySelector('#projection-mask');
  const panel = document.querySelector('#projection-editor');
  const open = document.querySelector('#edit-projection');
  const done = document.querySelector('#projection-done');
  const tool = document.querySelector('#projection-tool');
  const kind = document.querySelector('#projection-kind');
  const enabled = document.querySelector('#projection-enabled');
  const regions = document.querySelector('#projection-regions');
  const finish = document.querySelector('#projection-close');
  const undo = document.querySelector('#projection-undo');
  const remove = document.querySelector('#projection-delete');
  const hint = document.querySelector('#projection-hint');
  const context = canvas.getContext('2d');
  const history = [];
  let mask = loadMask();
  let editing = false;
  let draft = [];
  let hover;
  let gesture;
  let selected = -1;
  let activePoint = -1;
  let width = 1;
  let height = 1;
  let density = 1;

  function path(points, closed = true) {
    return traceProjectionPath(new Path2D(), points, width, height, closed);
  }

  function distance(a, b) {
    return Math.hypot((a.x - b.x) * width, (a.y - b.y) * height);
  }

  function drawGuides(points, color, closed, showPoints) {
    context.strokeStyle = color;
    context.lineWidth = 1.4;
    context.stroke(path(points, closed));
    if (!showPoints) return;
    for (const [index, anchor] of points.entries()) {
      const x = anchor.x * width;
      const y = anchor.y * height;
      for (const handle of [incomingHandle(anchor), { x: anchor.hx, y: anchor.hy }]) {
        if (!(handle.x || handle.y)) continue;
        const endX = x + handle.x * width;
        const endY = y + handle.y * height;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(endX, endY);
        context.stroke();
        context.fillStyle = color;
        context.beginPath();
        context.arc(endX, endY, 3.5, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = index === activePoint || (!closed && index === 0) ? color : '#152016';
      context.fillRect(x - 4, y - 4, 8, 8);
      context.strokeRect(x - 4, y - 4, 8, 8);
    }
  }

  function drawTransformBox(points, color) {
    const bounds = projectionBounds(points);
    context.strokeStyle = color;
    context.lineWidth = 1;
    context.setLineDash([4, 5]);
    context.strokeRect(bounds.left * width, bounds.top * height,
      (bounds.right - bounds.left) * width, (bounds.bottom - bounds.top) * height);
    context.setLineDash([]);
    for (const [column, row] of resizeHandles) {
      const { x, y } = handlePosition(bounds, column, row);
      context.fillStyle = '#152016';
      context.fillRect(x * width - 4, y * height - 4, 8, 8);
      context.strokeRect(x * width - 4, y * height - 4, 8, 8);
    }
  }

  function pickEdge(point) {
    let closest;
    for (const [shapeIndex, shape] of mask.shapes.entries()) {
      const edge = findProjectionEdge(shape.points, point, width, height);
      if (edge.distance <= 13 && (!closest || edge.distance < closest.distance
        || (edge.distance === closest.distance && shapeIndex === selected))) {
        closest = { ...edge, shapeIndex };
      }
    }
    return closest;
  }

  function draw() {
    context.setTransform(density, 0, 0, density, 0, 0);
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, width, height);
    const shapes = mask.shapes.map((shape, index) => index === gesture?.shapeIndex
      ? { ...shape, points: gesture.points } : shape);
    if (mask.enabled) {
      context.globalAlpha = editing ? 0.66 : 1;
      context.fillStyle = '#000';
      context.fillRect(0, 0, width, height);
      context.globalCompositeOperation = 'destination-out';
      context.globalAlpha = 1;
      for (const shape of shapes) {
        if (shape.kind === 'reveal') context.fill(path(shape.points), 'evenodd');
      }
      context.globalCompositeOperation = 'source-over';
      context.globalAlpha = editing ? 0.66 : 1;
      for (const shape of shapes) {
        if (shape.kind === 'cutout') {
          context.save();
          context.globalCompositeOperation = 'destination-out';
          context.globalAlpha = 1;
          const cutout = path(shape.points);
          if (editing) context.fill(cutout, 'evenodd');
          context.restore();
          context.fill(path(shape.points), 'evenodd');
        }
      }
    }
    context.globalAlpha = 1;
    if (!editing) return;

    for (const [index, shape] of shapes.entries()) {
      context.globalAlpha = index === selected ? 1 : 0.48;
      drawGuides(shape.points, colors[shape.kind], true, index === selected && tool.value === 'points');
      if (index === selected && tool.value === 'transform') drawTransformBox(shape.points, colors[shape.kind]);
    }
    context.globalAlpha = 1;
    if (hover && tool.value === 'curve' && !gesture) {
      const edge = pickEdge(hover);
      if (edge) {
        context.fillStyle = colors[shapes[edge.shapeIndex].kind];
        context.beginPath();
        context.arc(edge.x * width, edge.y * height, 4.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    if (gesture?.type === 'rectangle') {
      drawGuides(rectanglePoints(gesture.start, gesture.end), colors[kind.value], true, false);
    } else if (draft.length) {
      if (hover && !gesture) {
        const next = distance(draft[0], hover) <= 12 && draft.length >= 3 ? draft[0] : hover;
        context.setLineDash([5, 4]);
        context.globalAlpha = 0.65;
        drawGuides([draft.at(-1), next], colors[kind.value], false, false);
        context.globalAlpha = 1;
        context.setLineDash([]);
      }
      drawGuides(draft, colors[kind.value], false, true);
    }
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = Math.max(1, bounds.width);
    height = Math.max(1, bounds.height);
    density = Math.min(window.devicePixelRatio, 2, 2560 / width, 1440 / height);
    canvas.width = Math.max(1, Math.round(width * density));
    canvas.height = Math.max(1, Math.round(height * density));
    draw();
  }

  function updatePanel() {
    enabled.checked = mask.enabled;
    enabled.disabled = mask.shapes.length === 0;
    finish.disabled = draft.length < 3;
    undo.disabled = draft.length === 0 && history.length === 0;
    remove.disabled = selected === -1;
    tool.disabled = kind.disabled = draft.length > 0;
    regions.replaceChildren(
      new Option(mask.shapes.length ? 'Select a shape' : 'No shapes yet', '-1'),
      ...mask.shapes.map((shape, index) =>
        new Option((shape.kind === 'reveal' ? 'Reveal' : 'Cutout') + ' ' + (index + 1), String(index))),
    );
    regions.value = String(selected);
  }

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(mask));
    } catch {
      hint.textContent = 'Browser storage is unavailable. This mask will last until you close the page.';
    }
    updatePanel();
    draw();
  }

  function change(next) {
    history.push(mask);
    if (history.length > 40) history.shift();
    mask = next;
    persist();
  }

  function addShape(points) {
    selected = mask.shapes.length;
    activePoint = -1;
    const shape = { kind: kind.value, points };
    const firstReveal = shape.kind === 'reveal' && !mask.shapes.some(entry => entry.kind === 'reveal');
    change({ enabled: mask.enabled || firstReveal, shapes: [...mask.shapes, shape] });
    hint.textContent = 'Shape saved. Use Move / Resize, Points, or Curve to refine it.';
  }

  function closeDraft() {
    if (draft.length < 3 || gesture) return;
    const points = draft;
    draft = [];
    addShape(points);
  }

  function undoChange() {
    if (gesture) return;
    if (draft.length) {
      draft.pop();
      updatePanel();
      draw();
    } else if (history.length) {
      mask = history.pop();
      selected = -1;
      activePoint = -1;
      persist();
    }
  }

  function select(index) {
    selected = index;
    activePoint = -1;
    updatePanel();
    draw();
  }

  function setMode(next) {
    editing = next;
    panel.hidden = !editing;
    canvas.classList.toggle('editing', editing);
    document.body.classList.toggle('projection-editing', editing);
    if (editing) {
      tool.focus();
    } else {
      draft = [];
      gesture = undefined;
      hover = undefined;
      open.focus();
    }
    canvas.style.cursor = '';
    onModeChange();
    updatePanel();
    draw();
  }

  function position(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: clamp((event.clientX - bounds.left) / width),
      y: clamp((event.clientY - bounds.top) / height),
      hx: 0, hy: 0, ix: 0, iy: 0,
    };
  }

  function pickPoint(point) {
    const current = mask.shapes[selected];
    if (!current) return null;
    for (const [index, anchor] of current.points.entries()) {
      const incoming = incomingHandle(anchor);
      for (const [side, handle] of [['in', incoming], ['out', { x: anchor.hx, y: anchor.hy }]]) {
        if ((handle.x || handle.y) && distance({ x: anchor.x + handle.x, y: anchor.y + handle.y }, point) <= 8
          && distance(anchor, point) > 5) return { index, side };
      }
    }
    const index = current.points.findIndex(anchor => distance(anchor, point) <= 10);
    return index < 0 ? null : { index, side: 'anchor' };
  }

  function hitShape(point) {
    context.save();
    context.setTransform(1, 0, 0, 1, 0, 0);
    const index = mask.shapes.findLastIndex(shape =>
      context.isPointInPath(path(shape.points), point.x * width, point.y * height, 'evenodd')
      || shape.points.some(anchor => distance(anchor, point) <= 10));
    context.restore();
    return index;
  }

  function pickResize(point) {
    const shape = mask.shapes[selected];
    if (!shape) return null;
    const bounds = projectionBounds(shape.points);
    const handle = resizeHandles.find(([column, row]) => distance(handlePosition(bounds, column, row), point) <= 10);
    return handle ? { bounds, handle } : null;
  }

  function shapeGesture(type, start, extra = {}) {
    const original = mask.shapes[selected].points;
    return { type, start, shapeIndex: selected, original, points: original, ...extra };
  }

  function beginGesture(point) {
    if (tool.value === 'pen') {
      if (draft.length >= 3 && distance(draft[0], point) <= 12) {
        closeDraft();
        return;
      }
      if (draft.length && distance(draft.at(-1), point) <= 8) {
        draft[draft.length - 1] = breakOutgoingHandle(draft.at(-1));
        draw();
        return;
      }
      draft.push(point);
      return { type: 'pen', start: point };
    }
    if (tool.value === 'rectangle') return { type: 'rectangle', start: point, end: point };
    if (tool.value === 'transform') {
      const resize = pickResize(point);
      if (resize) return shapeGesture('resize', point, resize);
      select(hitShape(point));
      if (selected >= 0) return shapeGesture('move', point);
      return;
    }
    if (tool.value === 'curve') {
      const edge = pickEdge(point);
      if (!edge) return;
      select(edge.shapeIndex);
      return shapeGesture('curve', point, { edge });
    }
    let hit = pickPoint(point);
    if (!hit) {
      select(hitShape(point));
      hit = pickPoint(point);
    }
    if (!hit) return;
    activePoint = hit.index;
    return shapeGesture('point', point, hit);
  }

  function resizeFromDrag(bounds, handle, dx, dy) {
    const [column, row] = handle;
    const minimumWidth = Math.min(bounds.right - bounds.left, 12 / width);
    const minimumHeight = Math.min(bounds.bottom - bounds.top, 12 / height);
    return {
      left: column === -1 ? Math.min(bounds.right - minimumWidth, clamp(bounds.left + dx)) : bounds.left,
      right: column === 1 ? Math.max(bounds.left + minimumWidth, clamp(bounds.right + dx)) : bounds.right,
      top: row === -1 ? Math.min(bounds.bottom - minimumHeight, clamp(bounds.top + dy)) : bounds.top,
      bottom: row === 1 ? Math.max(bounds.top + minimumHeight, clamp(bounds.bottom + dy)) : bounds.bottom,
    };
  }

  function updateGesture(point) {
    const { start, type, original } = gesture;
    const dx = point.x - start.x;
    const dy = point.y - start.y;
    if (type === 'pen') {
      const curved = distance(start, point) > 4;
      draft[draft.length - 1] = {
        ...start, hx: curved ? dx : 0, hy: curved ? dy : 0, ix: curved ? -dx : 0, iy: curved ? -dy : 0,
      };
      return;
    }
    if (type === 'rectangle') {
      gesture.end = point;
      return;
    }
    if (distance(start, point) < 0.5) {
      gesture.points = original;
    } else if (type === 'move') {
      gesture.points = translateProjectionShape(original, dx, dy);
    } else if (type === 'resize') {
      const { bounds, handle } = gesture;
      gesture.points = resizeProjectionShape(original, bounds, resizeFromDrag(bounds, handle, dx, dy));
    } else if (type === 'curve') {
      const { index, t } = gesture.edge;
      gesture.points = curveProjectionEdge(original, index, t, dx, dy);
    } else {
      const { index, side } = gesture;
      const anchor = original[index];
      const incoming = incomingHandle(anchor);
      const points = original.slice();
      if (side === 'in') points[index] = { ...anchor, ix: incoming.x + dx, iy: incoming.y + dy };
      else if (side === 'out') {
        points[index] = { ...anchor, ix: incoming.x, iy: incoming.y, hx: anchor.hx + dx, hy: anchor.hy + dy };
      } else {
        points[index] = { ...anchor, x: clamp(anchor.x + dx), y: clamp(anchor.y + dy) };
      }
      gesture.points = points;
    }
  }

  canvas.addEventListener('pointerdown', event => {
    if (!editing || gesture || event.button !== 0) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    gesture = beginGesture(position(event));
    if (!gesture) return;
    gesture.id = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    updatePanel();
    draw();
  });

  canvas.addEventListener('pointermove', event => {
    if (gesture && event.pointerId !== gesture.id) return;
    const point = position(event);
    hover = point;
    if (gesture) updateGesture(point);
    else if (tool.value === 'transform') {
      canvas.style.cursor = pickResize(point)?.handle[2] ?? 'move';
    }
    draw();
  });

  canvas.addEventListener('pointerleave', () => {
    hover = undefined;
    draw();
  });

  canvas.addEventListener('pointerup', event => {
    if (event.pointerId !== gesture?.id) return;
    updateGesture(position(event));
    const completed = gesture;
    gesture = undefined;
    if (completed.type === 'rectangle') {
      const end = position(event);
      if (Math.abs(end.x - completed.start.x) * width >= 5 && Math.abs(end.y - completed.start.y) * height >= 5) {
        addShape(rectanglePoints(completed.start, end));
      }
    } else if (completed.shapeIndex !== undefined && completed.points !== completed.original) {
      const shapes = mask.shapes.slice();
      shapes[completed.shapeIndex] = { ...shapes[completed.shapeIndex], points: completed.points };
      change({ ...mask, shapes });
    }
    updatePanel();
    draw();
  });

  canvas.addEventListener('pointercancel', event => {
    if (event.pointerId !== gesture?.id) return;
    if (gesture.type === 'pen') draft.pop();
    gesture = undefined;
    updatePanel();
    draw();
  });

  open.addEventListener('click', () => setMode(true));
  done.addEventListener('click', () => {
    closeDraft();
    setMode(false);
  });
  tool.addEventListener('change', () => {
    canvas.style.cursor = '';
    hint.textContent = {
      pen: 'Drag for curves. Click the last anchor to straighten the next segment. Click the first anchor or press Enter to close.',
      rectangle: 'Drag across the projection to draw a rectangle.',
      points: 'Pick a shape, then drag its square anchors or round curve handles.',
      transform: 'Drag a shape to move it. Drag a side or corner of its bounding box to resize.',
      curve: 'Grab and drag a shape edge to bend it.',
    }[tool.value];
    draw();
  });
  regions.addEventListener('change', () => {
    if (!draft.length && (tool.value === 'pen' || tool.value === 'rectangle')) {
      tool.value = 'points';
      tool.dispatchEvent(new Event('change'));
    }
    select(Number(regions.value));
  });
  enabled.addEventListener('change', () => change({ ...mask, enabled: enabled.checked }));
  finish.addEventListener('click', closeDraft);
  undo.addEventListener('click', undoChange);
  remove.addEventListener('click', () => {
    if (selected < 0 || gesture) return;
    const shapes = mask.shapes.filter((_, index) => index !== selected);
    selected = -1;
    activePoint = -1;
    change({ enabled: mask.enabled && shapes.length > 0, shapes });
  });
  document.querySelector('#projection-move').addEventListener('click', () => panel.classList.toggle('left'));

  resize();
  window.addEventListener('resize', resize);
  return {
    get editing() { return editing; },
    handleKey(event) {
      if (!editing) return false;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        undoChange();
      } else if (event.key === 'Escape' && draft.length && !gesture) {
        event.preventDefault();
        draft = [];
        updatePanel();
        draw();
      } else if (event.key === 'Enter' && draft.length >= 3
        && !event.target.closest?.('button, select, input')) {
        event.preventDefault();
        closeDraft();
      }
      return true;
    },
  };
}
