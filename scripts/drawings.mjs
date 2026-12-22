#!/usr/bin/env node
/*
 * The docs' pen drawings, in the same hand as the drawings in the Symplax dashboard: shaky double edges,
 * hatched shade, one green light, the same ground and the same sun. Each drawing is written twice, dark ink for
 * the light page and light ink for the dark one, to images/drawings/<name>-light.svg and <name>-dark.svg.
 *
 *   node scripts/drawings.mjs
 *
 * The pen is seeded, so running it again draws exactly the same lines.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'images', 'drawings');
const GROUND = 112;

const THEMES = {
  light: { ink: '#0a0a0a', paper: '#ffffff', accent: '#059669', amber: '#d97706' },
  dark: { ink: '#f4f4f5', paper: '#000000', accent: '#10b981', amber: '#f59e0b' },
};

// ---- The pen (as src/cloud/components/AppsSkyline.tsx in the product) ----

const n = (v) => v.toFixed(1);
const poly = (list) => list.map(([x, y]) => `${n(x)},${n(y)}`).join(' ');
const trace = (pts) => pts.map(([x, y], k) => `${k ? 'L' : 'M'}${n(x)},${n(y)}`).join('');

function seeded(seed) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pen(seed) {
  const r = seeded(seed);
  const jitter = (amount) => (r() - 0.5) * 2 * amount;
  const edge = (a, b) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    let d = '';
    for (let pass = 0; pass < 2; pass++) {
      const s = -r() * 1.6;
      const e = len + r() * 1.6;
      d += `M${n(a[0] + (dx / len) * s + jitter(0.6))},${n(a[1] + (dy / len) * s + jitter(0.6))}`;
      d += `L${n(a[0] + (dx / len) * e + jitter(0.6))},${n(a[1] + (dy / len) * e + jitter(0.6))}`;
    }
    return d;
  };
  const line = (a, b) => `M${n(a[0] + jitter(0.35))},${n(a[1] + jitter(0.35))}L${n(b[0] + jitter(0.35))},${n(b[1] + jitter(0.35))}`;
  /** A closed shape, every side gone over twice. */
  const shape = (pts) => pts.map((pt, k) => edge(pt, pts[(k + 1) % pts.length])).join('');
  /** A round, wobbled. */
  const ring = (cx, cy, rx, ry = rx, from = 0, to = 2, steps = 22) => {
    const out = [];
    for (let k = 0; k <= steps; k++) {
      const a = (from + ((to - from) * k) / steps) * Math.PI;
      out.push([cx + Math.cos(a) * rx + (r() - 0.5) * 0.6, cy + Math.sin(a) * ry + (r() - 0.5) * 0.6]);
    }
    return out;
  };
  return { r, jitter, edge, line, shape, ring };
}

/** The sun, the ground and the shade under it: the backdrop of every drawing. */
function scenery(p) {
  const { r, edge, line } = p;
  const sunX = 190;
  const sunY = 28;
  const sunR = 9;
  const sun = trace(p.ring(sunX, sunY, sunR));
  let sunShade = '';
  for (let dy = 1; dy < sunR - 0.5; dy += 2.4) {
    const half = Math.sqrt(sunR * sunR - dy * dy);
    sunShade += line([sunX - half + 0.8, sunY + dy], [sunX + half - 0.8, sunY + dy]);
  }
  const ground = edge([6, GROUND], [214, GROUND]);
  let shade = '';
  for (let gx = 10; gx < 212; gx += 3.4) shade += line([gx, GROUND + 1.5], [gx - 3, GROUND + 5 + r() * 3]);
  let dots = '';
  for (let k = 0; k < 40; k++) dots += `M${n(8 + r() * 204)},${n(GROUND + 9 + r() * 9)}h0.01`;
  return [
    { d: sun, w: 1.1, o: 0.8 },
    { d: sunShade, w: 0.85, o: 0.5 },
    { d: shade, w: 0.8, o: 0.45 },
    { d: dots, w: 1.5, o: 0.4 },
    { d: ground, w: 1.2, o: 0.92 },
  ];
}

// ---- Things to draw ----

const DEPTH = 7;
const RISE = 3.5;

/** A block seen a little from the side: front, shaded side, top. Returns its layers. */
function block(p, x, base, w, h, { hatch = true } = {}) {
  const { edge, line, r } = p;
  const top = base - h;
  const front = [[x, top], [x + w, top], [x + w, base], [x, base]];
  const side = [[x + w, top], [x + w + DEPTH, top - RISE], [x + w + DEPTH, base - RISE], [x + w, base]];
  const roof = [[x, top], [x + w, top], [x + w + DEPTH, top - RISE], [x + DEPTH, top - RISE]];
  let edges = p.shape(front);
  edges += edge(front[1], side[1]) + edge(side[1], side[2]) + edge(side[3], side[2]);
  edges += edge(front[0], roof[3]) + edge(roof[3], roof[2]);
  let shade = '';
  if (hatch) {
    for (let hx = x + w + 1.4; hx < x + w + DEPTH - 0.4; hx += 2.1) {
      const shift = ((hx - (x + w)) / DEPTH) * RISE;
      shade += line([hx, base - shift], [hx, base - shift - (h - RISE) * (0.55 + 0.45 * r())]);
    }
  }
  return { top, layers: [{ paper: [front, side, roof] }, { d: shade, w: 0.8, o: 0.55 }, { d: edges, w: 1.15, o: 0.92 }] };
}

/** A building with windows, some lit. */
function building(p, x, w, h, litShare = 0.7, tone = 'accent') {
  const { edge, jitter, r } = p;
  const b = block(p, x, GROUND, w, h);
  const top = b.top;
  const dx = x + w / 2 - 3;
  let door = edge([dx, GROUND], [dx, GROUND - 9]) + edge([dx, GROUND - 9], [dx + 6, GROUND - 9]) + edge([dx + 6, GROUND - 9], [dx + 6, GROUND]);
  const cols = Math.max(1, Math.floor((w - 8) / 9));
  const rows = Math.max(1, Math.floor((h - 22) / 12));
  const ww = 4.5;
  const gapX = cols > 1 ? (w - 10 - cols * ww) / (cols - 1) : 0;
  const startX = cols > 1 ? x + 5 : x + (w - ww) / 2;
  let windows = '';
  let lit = '';
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const rect = `M${n(startX + col * (ww + gapX) + jitter(0.2))},${n(top + 8 + row * 12 + jitter(0.2))}h${ww}v6h${-ww}z`;
      windows += rect;
      if (r() < litShare) lit += rect;
    }
  }
  return [...b.layers, { d: door, w: 1.1, o: 0.9 }, { d: windows, w: 0.8, o: 0.6 }, { d: lit, fill: tone, fo: 0.75 }];
}

const RY = 5;
/** A database drum, its band lights on. */
function drum(p, x, w, h, { dashed = false, lights = true } = {}) {
  const { edge, line, r } = p;
  const rx = w / 2;
  const cx = x + rx;
  const top = GROUND - h - RY;
  const base = GROUND - RY;
  const back = p.ring(cx, top, rx, RY, 1, 2, 14);
  const front = p.ring(cx, base, rx, RY, 0, 1, 14);
  let edges = trace(p.ring(cx, top, rx, RY, 0, 1, 14)) + trace(back) + trace(front);
  edges += dashed ? `M${n(x)},${n(top)}V${n(base)}M${n(x + w)},${n(top)}V${n(base)}` : edge([x, top], [x, base]) + edge([x + w, top], [x + w, base]);
  const ys = [top];
  for (let b = 1; b < 3; b++) {
    const y = top + ((base - top) * b) / 3;
    ys.push(y);
    if (!dashed) edges += trace(p.ring(cx, y, rx, RY, 0, 1, 12));
  }
  ys.push(base);
  if (dashed) return [{ d: edges, w: 1.1, o: 0.6, dash: '3 3.5' }];
  let shade = '';
  for (let hx = x + w - 6.5; hx < x + w - 0.6; hx += 2.1) {
    const t = Math.sqrt(Math.max(0, 1 - ((hx - cx) / rx) ** 2));
    shade += line([hx, base + RY * t - 1], [hx, base + RY * t - 1 - (h - 2) * (0.5 + 0.5 * r())]);
  }
  let slots = '';
  for (let b = 0; b < 3; b++) {
    const mid = (ys[b] + ys[b + 1]) / 2 + RY * 0.55;
    slots += `M${n(x + 6)},${n(mid - 1.6)}h6v3.2h-6z`;
  }
  return [{ paper: [[...back, ...front]] }, { d: shade, w: 0.8, o: 0.55 }, { d: edges, w: 1.15, o: 0.92 }, { d: slots, w: 0.8, o: 0.7, fill: lights ? 'accent' : undefined, fo: 0.75 }];
}

/** A gear. */
function gear(p, cx, cy, radius, teeth, turn) {
  const { edge, line } = p;
  const rim = [];
  for (let k = 0; k < teeth; k++) {
    const at = (share, far) => {
      const a = ((k + share) / teeth) * Math.PI * 2 + turn;
      return [cx + Math.cos(a) * far, cy + Math.sin(a) * far];
    };
    rim.push(at(0, radius), at(0.16, radius + 5), at(0.44, radius + 5), at(0.6, radius));
  }
  let edges = '';
  for (let k = 0; k < rim.length; k++) edges += edge(rim[k], rim[(k + 1) % rim.length]);
  edges += trace(p.ring(cx, cy, radius * 0.46));
  let shade = '';
  for (let x = radius * 0.56; x < radius - 1; x += 2.4) {
    const half = Math.sqrt(radius * radius - x * x) - 2;
    shade += line([cx + x, cy - half * 0.5], [cx + x, cy + half]);
  }
  return [{ paper: [rim] }, { d: shade, w: 0.8, o: 0.5 }, { d: edges, w: 1.15, o: 0.92 }, { d: trace(p.ring(cx, cy, radius * 0.2)), fill: 'accent', fo: 0.75, w: 0.9 }];
}

/** A server rack: a tall box of units, each with a light. */
function rack(p, x, w, h, units = 5, litShare = 1) {
  const { edge, r } = p;
  const b = block(p, x, GROUND, w, h);
  const step = (h - 8) / units;
  let lines = '';
  let leds = '';
  let off = '';
  for (let u = 0; u < units; u++) {
    const y = b.top + 4 + u * step;
    lines += edge([x + 4, y], [x + w - 4, y]) + edge([x + 4, y + step - 2], [x + w - 4, y + step - 2]);
    lines += edge([x + w - 18, y + step / 2 - 1], [x + w - 8, y + step / 2 - 1]);
    const led = `M${n(x + 7)},${n(y + step / 2 - 2.2)}h4v3.6h-4z`;
    if (r() < litShare) leds += led; else off += led;
  }
  return [...b.layers, { d: lines, w: 0.85, o: 0.7 }, { d: off, w: 0.8, o: 0.6 }, { d: leds, w: 0.8, o: 0.8, fill: 'accent', fo: 0.75 }];
}

/** A key lying on the ground, bow to the left at bx. */
function key(p, bx, length = 50) {
  const { edge, line } = p;
  const by = GROUND - 9;
  const end = bx + length;
  const bow = p.ring(bx, by, 8.5);
  let d = trace(bow);
  d += edge([bx + 8.5, by - 2], [end, by - 2]) + edge([bx + 8.5, by + 2], [end, by + 2]) + edge([end, by - 2], [end, by + 2]);
  d += edge([end - 12, by + 2], [end - 12, GROUND - 0.5]) + edge([end - 5.5, by + 2], [end - 5.5, GROUND - 0.5]) + edge([end - 12, GROUND - 0.5], [end - 5.5, GROUND - 0.5]);
  let shade = '';
  for (let hx = bx + 11; hx < end - 14; hx += 2.6) shade += line([hx, by + 1.5], [hx - 1.2, by - 0.8]);
  return [{ paper: [bow] }, { d: shade, w: 0.8, o: 0.55 }, { d: trace(p.ring(bx, by, 3)), fill: 'accent', fo: 0.75, w: 0.9 }, { d, w: 1.15, o: 0.92 }];
}

/** An arrow along a curve, ending in a head. */
function arrow(p, pts, { dash } = {}) {
  const { edge } = p;
  const a = pts[pts.length - 2];
  const b = pts[pts.length - 1];
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const head = (s) => [b[0] - Math.cos(ang + s) * 6, b[1] - Math.sin(ang + s) * 6];
  return [{ d: trace(pts), w: 1.1, o: 0.75, dash }, { d: edge(head(0.5), b) + edge(head(-0.5), b), w: 1.15, o: 0.9 }];
}

/** Points along a quadratic curve. */
function bend(a, c, b, steps = 18) {
  const out = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    out.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]);
  }
  return out;
}

/** A house with a pitched roof, a door and a lit window. */
function house(p, x, w, h, ridge = 22) {
  const { edge, line, r } = p;
  const base = GROUND;
  const top = base - h;
  const apex = [x + w / 2, top - ridge];
  const front = [[x, top], [x + w, top], [x + w, base], [x, base]];
  const gable = [[x, top], apex, [x + w, top]];
  const side = [[x + w, top], [x + w + DEPTH, top - RISE], [x + w + DEPTH, base - RISE], [x + w, base]];
  const roof = [apex, [apex[0] + DEPTH, apex[1] - RISE], [x + w + DEPTH, top - RISE], [x + w, top]];
  let edges = p.shape(front) + edge(gable[0], gable[1]) + edge(gable[1], gable[2]);
  edges += edge(apex, roof[1]) + edge(roof[1], roof[2]) + edge(front[1], side[1]) + edge(side[1], side[2]) + edge(side[3], side[2]);
  let shade = '';
  for (let hx = x + w + 1.4; hx < x + w + DEPTH - 0.4; hx += 2.1) {
    const shift = ((hx - (x + w)) / DEPTH) * RISE;
    shade += line([hx, base - shift], [hx, base - shift - (h - RISE) * (0.55 + 0.45 * r())]);
  }
  for (let k = 1; k < 6; k++) {
    const t = k / 6;
    const a = [apex[0] + (x + w - apex[0]) * t, apex[1] + (top - apex[1]) * t];
    shade += line(a, [a[0] + DEPTH, a[1] - RISE]);
  }
  const dx = x + 8;
  const door = edge([dx, base], [dx, base - 16]) + edge([dx, base - 16], [dx + 9, base - 16]) + edge([dx + 9, base - 16], [dx + 9, base]);
  const win = `M${n(x + w - 20)},${n(top + 10)}h11v9h-11z`;
  const cross = `M${n(x + w - 14.5)},${n(top + 10)}v9M${n(x + w - 20)},${n(top + 14.5)}h11`;
  return [
    { paper: [front, gable, side, roof] },
    { d: shade, w: 0.8, o: 0.55 },
    { d: edges + door, w: 1.15, o: 0.92 },
    { d: win, fill: 'accent', fo: 0.75, w: 0.8 },
    { d: cross, w: 0.8, o: 0.7 },
  ];
}

/** A rack drawn in dashes: one not there yet. */
function dashedRack(p, x, w, h) {
  const top = GROUND - h;
  const d = `M${x},${GROUND}V${top}H${x + w}V${GROUND}M${x + w},${top}L${x + w + DEPTH},${top - RISE}V${GROUND - RISE}M${x},${top}L${x + DEPTH},${top - RISE}H${x + w + DEPTH}`;
  let units = '';
  for (let u = 1; u < 4; u++) units += `M${x + 4},${n(top + (h * u) / 4)}H${x + w - 4}`;
  return [{ d: d + units, w: 1.1, o: 0.6, dash: '3 3.5' }];
}

// ---- The drawings ----

const DRAWINGS = {
  /** A small town with a database beside it: apps and databases on one ground. */
  town(p) {
    return [...building(p, 34, 28, 54), ...building(p, 74, 32, 78), ...building(p, 118, 24, 40, 0.5), ...drum(p, 158, 30, 34)];
  },

  /** A building going up: one finished and lit, one dashed with a crane lifting the next floor. */
  deploy(p) {
    const { edge, line } = p;
    const crane = edge([158, GROUND], [158, 38]) + edge([164, GROUND], [164, 38]) + edge([118, 38], [176, 38]) + edge([118, 43], [176, 43]);
    let lattice = '';
    for (let y = GROUND - 8; y > 44; y -= 9) lattice += line([158, y], [164, y - 9]);
    for (let x = 122; x < 174; x += 8) lattice += line([x, 43], [x + 8, 38]);
    const cable = edge([128, 43], [128, 54]);
    const load = block(p, 120, 64, 16, 10, { hatch: false });
    const plot = `M98,${GROUND}V${GROUND - 46}H128V${GROUND}M98,${GROUND - 23}H128`;
    return [
      ...building(p, 40, 34, 74),
      { d: plot, w: 1.1, o: 0.6, dash: '3 3.5' },
      { d: crane, w: 1.15, o: 0.92 },
      { d: lattice, w: 0.8, o: 0.55 },
      { d: cable, w: 1, o: 0.8 },
      ...load.layers,
      { d: `M124,58h4v3h-4z`, fill: 'amber', fo: 0.8 },
    ];
  },

  /** Three drums, lights on. */
  databases(p) {
    return [...drum(p, 50, 36, 52), ...drum(p, 98, 36, 66), ...drum(p, 146, 36, 40)];
  },

  /** A drum and its copy, dashed, with an arrow from one to the other. */
  backups(p) {
    return [
      ...drum(p, 46, 40, 54),
      ...drum(p, 134, 40, 54, { dashed: true }),
      ...arrow(p, bend([70, 44], [112, 6], [150, 40]), { dash: '3 3' }),
    ];
  },

  /** A padlock with a key lying beside it. */
  'ssh-key'(p) {
    const { line } = p;
    const body = [[52, GROUND - 42], [98, GROUND - 42], [98, GROUND], [52, GROUND]];
    const shackle = trace(p.ring(75, GROUND - 42, 15, 20, 1, 2, 18));
    const inner = trace(p.ring(75, GROUND - 42, 9, 14, 1, 2, 14));
    let shade = '';
    for (let hx = 88; hx < 97; hx += 2.2) shade += line([hx, GROUND - 1], [hx, GROUND - 40]);
    const hole = trace(p.ring(75, GROUND - 25, 4)) + `M73,${GROUND - 21}L71.5,${GROUND - 12}H78.5L77,${GROUND - 21}`;
    return [
      { d: shackle + inner, w: 1.15, o: 0.92 },
      { paper: [body] },
      { d: shade, w: 0.8, o: 0.55 },
      { d: p.shape(body), w: 1.15, o: 0.92 },
      { d: hole, fill: 'accent', fo: 0.75, w: 0.9 },
      ...key(p, 126, 56),
    ];
  },

  /** Three people, side by side, one wearing the green badge. */
  team(p) {
    const out = [];
    const people = [[66, 30, false], [110, 40, true], [154, 26, false]];
    for (const [cx, h, badge] of people) {
      const head = p.ring(cx, GROUND - h - 14, 8);
      const shoulders = p.ring(cx, GROUND, 17, h - 2, 1, 2, 18);
      let shade = '';
      for (let hx = cx + 6; hx < cx + 16; hx += 2.3) shade += p.line([hx, GROUND - 1], [hx, GROUND - (h - 2) * Math.sqrt(Math.max(0, 1 - ((hx - cx) / 17) ** 2)) + 2]);
      out.push({ paper: [shoulders, head] }, { d: shade, w: 0.8, o: 0.5 }, { d: trace(shoulders) + trace(head), w: 1.15, o: 0.92 });
      if (badge) out.push({ d: trace(p.ring(cx - 7, GROUND - h + 12, 3)), fill: 'accent', fo: 0.8, w: 0.9 });
    }
    return out;
  },

  /** A terminal window with a prompt and a green cursor. */
  terminal(p) {
    const { edge } = p;
    const win = [[34, 30], [168, 30], [168, GROUND - 6], [34, GROUND - 6]];
    const bar = edge([34, 42], [168, 42]);
    const lights = trace(p.ring(42, 36, 2)) + trace(p.ring(49, 36, 2)) + trace(p.ring(56, 36, 2));
    const prompt = edge([44, 54], [50, 58]) + edge([50, 58], [44, 62]);
    const text = `M56,58H112M44,72H130M44,82H98`;
    return [
      { paper: [win] },
      { d: p.shape(win) + bar, w: 1.15, o: 0.92 },
      { d: lights, w: 0.9, o: 0.7 },
      { d: prompt, w: 1.2, o: 0.92 },
      { d: text, w: 1.1, o: 0.5, dash: '4 3' },
      { d: `M44,90h8v3h-8z`, fill: 'accent', fo: 0.85 },
    ];
  },

  /** A belt carrying boxes past a turning gear: work done in the background. */
  workers(p) {
    const { edge } = p;
    const y = GROUND - 12;
    let belt = edge([30, y], [176, y]) + edge([30, y + 8], [176, y + 8]);
    belt += trace(p.ring(30, y + 4, 4, 4, 0.5, 1.5, 10)) + trace(p.ring(176, y + 4, 4, 4, 1.5, 2.5, 10));
    let rollers = '';
    for (let x = 44; x < 170; x += 22) rollers += trace(p.ring(x, y + 4, 2.4));
    let legs = edge([40, y + 8], [40, GROUND]) + edge([166, y + 8], [166, GROUND]);
    const boxes = [...block(p, 58, y, 18, 14).layers, ...block(p, 102, y, 22, 18).layers, ...block(p, 146, y, 16, 12).layers];
    return [...gear(p, 66, 40, 17, 8, 0.3), { d: belt + legs, w: 1.15, o: 0.92 }, { d: rollers, w: 0.9, o: 0.6 }, ...boxes];
  },

  /** An alarm clock: the job runs on time. */
  clock(p) {
    const { edge } = p;
    const cx = 104;
    const cy = GROUND - 44;
    const face = p.ring(cx, cy, 32, 32, 0, 2, 30);
    let ticks = '';
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const len = k % 3 === 0 ? 6 : 3.5;
      ticks += edge([cx + Math.cos(a) * (27 - len), cy + Math.sin(a) * (27 - len)], [cx + Math.cos(a) * 27, cy + Math.sin(a) * 27]);
    }
    const hands = edge([cx, cy], [cx - 11, cy - 10]) + edge([cx, cy], [cx + 4, cy - 21]);
    const bells = trace(p.ring(cx - 26, cy - 30, 9, 7, 1, 2, 10)) + trace(p.ring(cx + 26, cy - 30, 9, 7, 1, 2, 10));
    const feet = edge([cx - 18, cy + 26], [cx - 26, GROUND]) + edge([cx + 18, cy + 26], [cx + 26, GROUND]);
    let shade = '';
    for (let x = 20; x < 31; x += 2.4) {
      const half = Math.sqrt(32 * 32 - x * x) - 2;
      shade += p.line([cx + x, cy - half * 0.4], [cx + x, cy + half]);
    }
    return [
      { d: bells + feet, w: 1.15, o: 0.92 },
      { paper: [face] },
      { d: shade, w: 0.8, o: 0.5 },
      { d: trace(face) + ticks, w: 1.15, o: 0.92 },
      { d: hands, w: 1.4, o: 0.92 },
      { d: trace(p.ring(cx, cy, 2.6)), fill: 'accent', fo: 0.85, w: 0.9 },
    ];
  },

  /** Crates stacked up, ready to open: apps that come packed. */
  catalog(p) {
    const { edge } = p;
    const a = block(p, 48, GROUND, 40, 30);
    const b = block(p, 96, GROUND, 40, 30);
    const c = block(p, 72, GROUND - 30, 40, 28);
    const straps = (x, base, h) => edge([x + 10, base], [x + 10, base - h]) + edge([x + 30, base], [x + 30, base - h]);
    return [
      ...a.layers, { d: straps(48, GROUND, 30), w: 0.9, o: 0.6 },
      ...b.layers, { d: straps(96, GROUND, 30), w: 0.9, o: 0.6 },
      ...c.layers, { d: straps(72, GROUND - 30, 28), w: 0.9, o: 0.6 },
      { d: `M${n(86)},${n(GROUND - 50)}h12v7h-12z`, fill: 'accent', fo: 0.8, w: 0.9 },
    ];
  },

  /** A server rack with a price tag on a string. */
  'buy-server'(p) {
    const { edge } = p;
    const tag = [[146, 52], [172, 52], [178, 60], [172, 68], [146, 68]];
    return [
      ...rack(p, 70, 52, 82),
      { d: edge([129, 40], [146, 58]), w: 0.9, o: 0.7 },
      { paper: [tag] },
      { d: p.shape(tag) + trace(p.ring(171, 60, 1.8)), w: 1.1, o: 0.9 },
      { d: `M151,58H164M151,63H160`, w: 1, o: 0.6 },
    ];
  },

  /** A server rack with a cable running to a plug at a socket. */
  'connect-server'(p) {
    const { edge } = p;
    const cable = bend([96, GROUND - 30], [130, GROUND + 4], [146, GROUND - 40], 20);
    const socket = [[150, GROUND - 58], [176, GROUND - 58], [176, GROUND - 26], [150, GROUND - 26]];
    const plug = [[140, GROUND - 48], [150, GROUND - 48], [150, GROUND - 36], [140, GROUND - 36]];
    return [
      ...rack(p, 40, 50, 76, 5, 0.8),
      { d: trace(cable), w: 1.15, o: 0.85 },
      { d: edge([163, GROUND - 26], [163, GROUND]), w: 1.15, o: 0.9 },
      { paper: [socket] },
      { d: p.shape(socket), w: 1.15, o: 0.92 },
      { paper: [plug] },
      { d: p.shape(plug) + edge([150, GROUND - 45], [156, GROUND - 45]) + edge([150, GROUND - 39], [156, GROUND - 39]), w: 1.1, o: 0.92 },
      { d: trace(p.ring(168, GROUND - 52, 2)), fill: 'accent', fo: 0.85, w: 0.9 },
    ];
  },
  /** A house with a rack of its own beside it, joined by a cable: Symplax at home. */
  home(p) {
    const cable = bend([118, GROUND - 6], [128, GROUND + 2], [140, GROUND - 14], 14);
    return [...house(p, 46, 62, 46), { d: trace(cable), w: 1.1, o: 0.8 }, ...rack(p, 138, 34, 64, 4)];
  },

  /** Two gears turning together: settings. */
  gears(p) {
    return [...gear(p, 84, 64, 24, 10, 0.1), ...gear(p, 134, 82, 15, 7, 0.45)];
  },

  /** A rack with a round arrow turning beside it: an update. */
  update(p) {
    const loop = p.ring(150, 64, 20, 20, 1.25, 2.95, 28);
    return [...rack(p, 56, 44, 64, 4), ...arrow(p, loop), { d: trace(p.ring(150, 64, 3)), fill: 'accent', fo: 0.85, w: 0.9 }];
  },

  /** A rack and a dashed rack, an arrow from one to the other: restoring onto a new machine. */
  restore(p) {
    return [...rack(p, 40, 42, 66, 4), ...dashedRack(p, 140, 42, 66), ...arrow(p, bend([74, 36], [114, 4], [150, 34]), { dash: '3 3' })];
  },
};


const SEEDS = { town: 11, deploy: 13, databases: 23, backups: 29, 'ssh-key': 47, team: 53, terminal: 59, workers: 61, clock: 67, catalog: 71, 'buy-server': 73, 'connect-server': 79, home: 83, gears: 89, update: 97, restore: 101 };

function render(name, theme) {
  const p = pen(SEEDS[name]);
  const layers = [...scenery(p), ...DRAWINGS[name](p)];
  const c = THEMES[theme];
  const body = layers
    .map((l) => {
      if (l.paper) return l.paper.map((pts) => `<polygon points="${poly(pts)}" fill="${c.paper}"/>`).join('');
      if (!l.d) return '';
      const fill = l.fill ? `fill="${c[l.fill]}" fill-opacity="${l.fo ?? 1}"` : 'fill="none"';
      const stroke = l.w ? `stroke="${l.fill ? c[l.fill] : c.ink}" stroke-width="${l.w}" stroke-opacity="${l.o ?? 1}"` : 'stroke="none"';
      const dash = l.dash ? ` stroke-dasharray="${l.dash}"` : '';
      return `<path d="${l.d}" ${fill} ${stroke}${dash}/>`;
    })
    .join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 134" width="440" height="268" stroke-linecap="round" stroke-linejoin="round">\n  ${body}\n</svg>\n`;
}

mkdirSync(OUT, { recursive: true });
for (const name of Object.keys(DRAWINGS)) {
  for (const theme of Object.keys(THEMES)) writeFileSync(join(OUT, `${name}-${theme}.svg`), render(name, theme));
}
console.log(`Drew ${Object.keys(DRAWINGS).length} drawings into ${OUT}`);
