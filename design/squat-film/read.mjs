// One independently delimited top-start rep, left side, level calibrated camera.
// Coordinates below are metres forward and up in the assumed movement plane.
export const tolerance = { knee: 5, bend: 5, lean: 3, thigh: 5, dropCm: 2, shin: 6 };
const deg = 180 / Math.PI;
const direction = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]) * deg;
const interior = (a, b, c) => {
  const gap = Math.abs(direction(b, a) - direction(b, c));
  return Math.min(gap, 360 - gap);
};

export function angles({ Hip: h, Knee: k, Ankle: a, Shoulder: s }) {
  return {
    knee: h && k && a && interior(h, k, a),
    bend: s && h && k && 180 - interior(s, h, k),
    lean: h && s && Math.abs(direction(h, s)),
    thigh: k && h && Math.atan2(h[1] - k[1], Math.abs(h[0] - k[0])) * deg,
    shin: a && k && direction(a, k),
    height: h?.[1],
  };
}

export function median(values) {
  const x = values.filter(Number.isFinite).sort((a, b) => a - b);
  const i = Math.floor(x.length / 2);
  return (x[i] + x[x.length - 1 - i]) / 2;
}

function coordinates(joints, camera, rectify, offsets) {
  const { distance, yaw, level, focal, aspectRatio } = camera;
  const c = Math.cos(yaw / deg), s = Math.sin(yaw / deg);
  const points = {};
  for (const name of ['Shoulder', 'Hip', 'Knee', 'Ankle']) {
    const p = joints['left' + name];
    if (!(p?.confidence >= 0.5)) continue;
    const [dx, dy] = offsets?.['near' + name].offset ?? [0, 0];
    const u = (0.5 - p.x) * aspectRatio / focal - dx / distance;
    const v = (p.y - 0.5) / focal - dy / distance;
    // Invert the pinhole mapping on x=0. Lateral displacement is unobserved.
    const z = rectify ? u * distance / (c + u * s) : u * distance;
    points[name] = [z, level - v * (rectify ? distance - z * s : distance)];
  }
  return points;
}

export function read(frames, camera, { turn, rectify = false, offsets } = {}) {
  const { fps, roll, pitch, side, distance, focal } = camera;
  if (roll !== 0 || pitch !== 0 || side !== 1 || !(distance > 0 && focal > 0)) return {};
  const rows = frames.map(f => angles(coordinates(f.joints, camera, rectify, offsets)));
  if (turn === undefined) {
    let low = Infinity;
    for (let i = 1; i < rows.length - 1; i++) {
      const h = rows.slice(i - 1, i + 2).map(r => r.height);
      if (!h.every(Number.isFinite)) continue;
      const y = median(h);
      if (y < low) { low = y; turn = i; }
    }
  }
  if (!Number.isInteger(turn) || !rows[turn]) return {};
  const near = (_, i) => Math.abs(i - turn) <= 0.07 * fps;
  const bottom = rows.filter(near);
  function atBottom(key) {
    const valid = bottom.map(r => r[key]).filter(Number.isFinite);
    return Number.isFinite(rows[turn][key]) && valid.length >= Math.max(3, 0.7 * bottom.length)
      ? median(valid) : NaN;
  }

  // As in the squat reader, a local run must support the turn, even
  // when the extremum of rolling medians occurs elsewhere in the rep.
  function peak(key, take) {
    const indices = rows.map((_, i) => i).filter(i => Number.isFinite(rows[i][key]));
    const values = [];
    let supported = false;
    for (let j = 1; j < indices.length - 1; j++) {
      const [a, b, c] = indices.slice(j - 1, j + 2);
      if (c - a > 0.14 * fps) continue;
      supported ||= near(null, b);
      values.push(median([rows[a][key], rows[b][key], rows[c][key]]));
    }
    return supported ? take(...values) : NaN;
  }

  const start = rows.slice(0, Math.ceil(0.15 * fps)).map(r => r.height);
  const flat = frames.every(f => f.flatSupport === true && ['leftHeel', 'leftToe'].every(k => {
    const p = f.joints[k];
    return p?.direct === true && Number.isFinite(p.x) && Number.isFinite(p.y);
  }));
  return {
    knee: peak('knee', Math.min), bend: peak('bend', Math.max),
    lean: atBottom('lean'), thigh: atBottom('thigh'),
    dropCm: start.every(Number.isFinite) ? 100 * (median(start) - atBottom('height')) : NaN,
    shin: flat ? peak('shin', Math.max) : NaN,
  };
}

// Calibration residuals must be from OTHER bodies under this exact protocol.
// Use total width (stricter than a half-width cap). No fallback to a point.
export function range(value, key, radius) {
  if (!Number.isFinite(value) || !Number.isFinite(radius) || radius < 0 || !(2 * radius <= tolerance[key])) return null;
  return [value - radius, value + radius];
}
