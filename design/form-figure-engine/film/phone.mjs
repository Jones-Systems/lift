// Metres in the figure's coordinates. Positive x is the person's left, z is forward.
const rad = Math.PI / 180;
export function camera(u, height, kind) {
  const aspectRatio = u() < .5 ? 9 / 16 : 16 / 9;
  const distance = u.range(2, 4.5), side = u() < .5 ? 1 : -1, yaw = u.range(-25, 25);
  const level = u.range(.2, 1.6), roll = u.range(-2.5, 2.5);
  const centre = kind === 'bench_press' ? .69 : height * (kind === 'overhead_press' ? .64 : .51);
  const pitch = Math.atan2(level - centre, distance) + u.range(-2, 2) * rad;
  // Choose between main and wide lenses. Allow framing mistakes.
  const max = distance / (height * (kind === 'overhead_press' ? 1.48 : 1.18));
  const longEdge = Math.max(1, aspectRatio);
  const focal = Math.max(.36 * longEdge, Math.min(max, u.range(.65, .92) * longEdge));
  return { centreZ: kind === 'bench_press' ? -.42 * height / 1.7 : 0, aspectRatio, distance, side, yaw, level, roll, pitch, focal, fps: u() < .5 ? 30 : 60 };
}

export function project({ aspectRatio, distance, side, yaw, level, roll, pitch, focal, centreZ = 0 }) {
  const c = Math.cos(yaw * rad), s = Math.sin(yaw * rad), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll * rad), sr = Math.sin(roll * rad);
  return ([x, y, z]) => {
    z -= centreZ;
    const dx = x * s - z * c * side, away = distance - side * x * c - z * s;
    const dy = (level - y) * cp - away * sp, depth = away * cp + (level - y) * sp;
    return { x: .5 + (cr * dx - sr * dy) * focal / depth / aspectRatio, y: .5 + (sr * dx + cr * dy) * focal / depth, depth };
  };
}

const names = ['Shoulder', 'Elbow', 'Wrist', 'Hip', 'Knee', 'Ankle'];
const inside = p => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
function event(u, fps, share, duration) {
  let active = u() < share;
  const end = Math.min(1, 1 / (duration * fps));
  return () => {
    if (active ? u() < end : u() < end * share / (1-share)) active = !active;
    return active;
  };
}

// Persistent offsets are per film. Lag is in seconds, including at 60 Hz.
function tracker(u, phone, faults, exercise) {
  const { side, fps, aspectRatio, focal } = phone;
  const out = event(u, fps, faults.outages[exercise], faults.outageSeconds[exercise]);
  const near = side === 1 ? 'left' : 'right', far = side === 1 ? 'right' : 'left';
  const switches = names.map(name => {
    const p = faults['near'+name];
    return event(u, fps, p.swap, p.run);
  });
  const points = Object.entries(faults).filter(([,p]) => p.offset).map(([key,p]) => {
    const name = key.replace(/^near/,near).replace(/^far/,far);
    const bias = p.offset.map((b,i) => b + u.g() * p.spread[i]);
    const drop = event(u, fps, p.drop, p.run);
    const rho = Math.exp(-1/(fps * p.seconds)), innovation = Math.sqrt(1-rho*rho);
    let dx = u.g(), dy = u.g();
    return (joints, xy, quality) => {
      dx = rho*dx + innovation*u.g();
      dy = rho*dy + innovation*u.g();
      if (drop() || !inside(xy)) return;
      const [low,mid,high] = p.confidence;
      const z = (.8*quality + .6*u.g()) / 1.28155;
      const confidence = Math.min(1, Math.max(.1, mid + z * (z>0 ? high-mid : mid-low)));
      const x = xy.x - side * (bias[0] + dx*p.shake[0]) * focal / xy.depth / aspectRatio;
      const y = xy.y + (bias[1] + dy*p.shake[1]) * focal / xy.depth;
      if (inside({x,y})) joints[name] = { x,y,confidence };
    };
  });
  const keys = Object.keys(faults).filter(k=>faults[k].offset).map(k=>k.replace(/^near/,near).replace(/^far/,far));
  const base = u.g(), decay = Math.exp(-1/(fps*faults.nearHip.seconds));
  let quality = u.g();
  return xy => {
    const joints = {};
    quality = quality*decay + Math.sqrt(1-decay*decay)*u.g();
    points.forEach((emit,i) => emit(joints,xy[keys[i]],.8*base+.6*quality));
    names.forEach((name,i) => {
      if (!switches[i]()) return;
      const a = near+name, b = far+name, saved = joints[a];
      if (joints[b]) joints[a] = joints[b]; else delete joints[a];
      if (saved) joints[b] = saved; else delete joints[b];
    });
    return out() ? {} : joints;
  };
}

export function film(u, phone, exercise, faults, world, tracked = false) {
  const { fps, aspectRatio } = phone, lens = project(phone);
  const observe = tracker(u, phone, faults, exercise), frames = [], bar = [];
  let whole = true;
  for (const {points,load} of world) {
    const t = frames.length / fps, xy = {};
    for (const key in points) {
      const p = lens(points[key]);
      xy[key] = p;
      if (!inside(p) || (key === 'nose' && p.y < .09*phone.focal/p.depth)
        || (key.endsWith('Ankle') && p.y > 1-.09*phone.focal/p.depth)) whole = false;
    }
    frames.push({ t, aspectRatio, joints: observe(xy) });
    if (tracked) {
      const p = lens(load);
      bar.push({ t, x:p.x, y:p.y, confidence:inside(p)?1:0 });
    }
  }
  return { input: { exercise, frames, ...(tracked ? {bar}:{}), protocol: { nominalFps: fps, mode:'offline', view:'side' } },
    clear: whole && Math.abs(phone.yaw)<=15, yaw: phone.yaw };
}
