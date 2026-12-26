// Table layout, physics and rules. No DOM here, so it runs under node and can be ported.
const Table = (() => {
  const GRAVITY = 900, MAX_SPEED = 1800, STEP = 0.001, BALL_R = 9;
  const FLIPPER_LEN = 58, FLIPPER_R = 7, FLIPPER_R_BASE = 9.2, FLIPPER_R_TIP = 4.2, SWING = 0.52, FLIP_UP = 18, FLIP_DOWN = 14;

  const seg = (ax, ay, bx, by, r = 3) => ({ ax, ay, bx, by, r });

  const walls = [
    seg(10, 200, 10, 800), seg(390, 200, 390, 780),
    seg(360, 250, 360, 780), seg(360, 780, 390, 780),
    seg(10, 290, 28, 318),
    seg(40, 600, 40, 665), seg(40, 665, 115, 706),
    seg(330, 600, 330, 665), seg(330, 665, 255, 706),
    // Deflectors over the outlanes. The gap to the guide below is just wider than the ball.
    seg(10, 548, 24, 578), seg(360, 548, 346, 578),
    seg(80, 590, 80, 650), seg(80, 650, 110, 668),
    seg(290, 590, 290, 650), seg(290, 650, 260, 668),
  ];
  for (let i = 0; i < 40; i++) {
    const a = Math.PI * (1 + i / 40), b = Math.PI * (1 + (i + 1) / 40);
    walls.push(seg(200 + 190 * Math.cos(a), 200 + 190 * Math.sin(a), 200 + 190 * Math.cos(b), 200 + 190 * Math.sin(b)));
  }

  // 3 top rollover lanes inside the upper arch (4 short brass guides spaced 34px apart).
  const rolloverGuides = [
    seg(134, 116, 134, 148, 2.5),
    seg(168, 116, 168, 148, 2.5),
    seg(202, 116, 202, 148, 2.5),
    seg(236, 116, 236, 148, 2.5),
  ];
  walls.push(...rolloverGuides);
  const rollovers = [
    { x: 151, y: 132, label: '1' },
    { x: 185, y: 132, label: '2' },
    { x: 219, y: 132, label: '3' },
  ];

  // One-way: lets the launched ball out of the lane and keeps it from falling back in.
  const gate = seg(360, 250, 390, 215);
  const slings = [seg(80, 590, 110, 668), seg(290, 590, 260, 668)];
  // Mushroom bumpers laid out after Bergmann's Clipper (1954).
  // Colour and point tiers follow measured hit frequency (200 simulated games):
  // rarer upper bumpers pay more; common lower bumpers pay less.
  const bumperPoints = { green: 100, yellow: 200, cobalt: 300, red: 500, cream: 1000 };
  const mushroom = (x, y, cap, r = 15, kick = 360) => ({ x, y, r, cap, kick, points: bumperPoints[cap] });
  const bumpers = [mushroom(185, 195, 'cream')];
  for (const [x, y, cap, r, kick] of [
    [118, 218, 'cream', 15, 520], [108, 270, 'red'], [62, 290, 'cobalt'],
    [115, 375, 'yellow'], [85, 450, 'yellow'], [62, 525, 'green', 20, 520],
  ]) bumpers.push(mushroom(x, y, cap, r, kick), mushroom(370 - x, y, cap, r, kick));
  const targets = [seg(28, 322, 28, 346, 4), seg(28, 354, 28, 378, 4), seg(28, 386, 28, 410, 4)];
  const flippers = [
    { x: 115, y: 710, rest: SWING, up: -SWING },
    { x: 255, y: 710, rest: Math.PI - SWING, up: Math.PI + SWING },
  ];
  // Kilometres are rounded game values, not the flight log.
  const legs = [
    { name: 'Yambol', km: 0 }, { name: 'Crete', km: 800 }, { name: 'African coast', km: 1300 },
    { name: 'Dakhla', km: 2100 }, { name: 'The Nile', km: 3400 },
  ];

  const ballInLane = () => ({ x: 375, y: 780 - 3 - BALL_R, vx: 0, vy: 0 });

  function newGame() {
    return {
      score: 0, balls: 3, leg: 0, over: false,
      ball: ballInLane(), charge: 0, message: 'Hold Space to cast off from Yambol',
      down: [false, false, false], resetIn: 0,
      rolloversLit: [false, false, false], rolloverResetIn: 0,
      angle: flippers.map(f => f.rest), bumperFlash: bumpers.map(() => 0), slingFlash: [0, 0],
      input: { left: false, right: false, plunge: false },
    };
  }

  function closest(s, x, y) {
    const dx = s.bx - s.ax, dy = s.by - s.ay;
    const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (y - s.ay) * dy) / (dx * dx + dy * dy)));
    return { x: s.ax + dx * t, y: s.ay + dy * t };
  }

  // Pushes the ball out of a contact at point p and bounces it. Returns the impact speed, or -1 if no contact.
  function collide(ball, p, radius, bounce, surfaceVx = 0, surfaceVy = 0) {
    const dx = ball.x - p.x, dy = ball.y - p.y, d = Math.hypot(dx, dy), min = BALL_R + radius;
    if (d >= min || d === 0) return -1;
    const nx = dx / d, ny = dy / d;
    ball.x = p.x + nx * min;
    ball.y = p.y + ny * min;
    const vn = (ball.vx - surfaceVx) * nx + (ball.vy - surfaceVy) * ny;
    if (vn >= 0) return 0;
    ball.vx -= (1 + bounce) * vn * nx;
    ball.vy -= (1 + bounce) * vn * ny;
    return -vn;
  }

  function kick(ball, from, speed) {
    const dx = ball.x - from.x, dy = ball.y - from.y, d = Math.hypot(dx, dy);
    const extra = speed - (ball.vx * dx + ball.vy * dy) / d;
    if (extra > 0) {
      ball.vx += extra * dx / d;
      ball.vy += extra * dy / d;
    }
  }

  function hitTarget(g, i) {
    g.down[i] = true;
    g.score += 500;
    if (!g.down.every(Boolean)) return;
    g.resetIn = 1;
    if (g.leg < legs.length - 1) {
      g.leg++;
      g.message = `Reached ${legs[g.leg].name}`;
    } else {
      g.message = 'Holding over the Nile';
    }
    g.score += 5000 * g.leg;
  }

  function drain(g) {
    g.balls--;
    if (g.balls === 0) {
      g.over = true;
      g.ball = null;
      g.message = 'Game over. Press Enter';
    } else {
      g.ball = ballInLane();
      g.message = 'Hold Space to launch';
    }
  }

  function tick(g, dt) {
    const omega = flippers.map((f, i) => {
      const held = !g.over && (i === 0 ? g.input.left : g.input.right);
      const goal = held ? f.up : f.rest, before = g.angle[i];
      const max = (held ? FLIP_UP : FLIP_DOWN) * dt;
      g.angle[i] += Math.max(-max, Math.min(max, goal - before));
      return (g.angle[i] - before) / dt;
    });
    g.bumperFlash = bumpers.map((_, i) => Math.max(0, (g.bumperFlash[i] || 0) - dt));
    g.slingFlash = g.slingFlash.map(t => Math.max(0, t - dt));
    if (g.resetIn > 0) {
      g.resetIn -= dt;
      if (g.resetIn <= 0) g.down = [false, false, false];
    }
    if (g.rolloverResetIn > 0) {
      g.rolloverResetIn -= dt;
      if (g.rolloverResetIn <= 0) g.rolloversLit = [false, false, false];
    }

    const ball = g.ball;
    if (!ball) return;
    const resting = ball.x > 360 && ball.y > 755 && Math.abs(ball.vy) < 40;
    if (g.input.plunge) {
      g.charge = Math.min(1, g.charge + dt);
    } else if (g.charge > 0) {
      if (resting) {
        ball.vy = -(1000 + 700 * g.charge);
        g.message = '';
      }
      g.charge = 0;
    }

    ball.vy += GRAVITY * dt;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > MAX_SPEED) {
      ball.vx *= MAX_SPEED / speed;
      ball.vy *= MAX_SPEED / speed;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    for (const w of walls) collide(ball, closest(w, ball.x, ball.y), w.r, 0.45);

    // Normal of the gate points up and to the left, into the playfield.
    if ((ball.x - gate.ax) * -35 + (ball.y - gate.ay) * -30 > 0) {
      collide(ball, closest(gate, ball.x, ball.y), gate.r, 0.45);
    }

    slings.forEach((s, i) => {
      const p = closest(s, ball.x, ball.y);
      if (collide(ball, p, s.r, 0.45) > 90) {
        // Above about 400 the two slings can rally the ball forever.
        kick(ball, p, 390);
        g.slingFlash[i] = 0.12;
        g.score += 10;
      }
    });

    bumpers.forEach((b, i) => {
      if (collide(ball, b, b.r, 0.6) >= 0) {
        kick(ball, b, b.kick);
        if (g.bumperFlash[i] === 0) g.score += b.points;
        g.bumperFlash[i] = 0.12;
      }
    });

    rollovers.forEach((r, i) => {
      if (!g.rolloversLit[i] && Math.abs(ball.x - r.x) < 13 && Math.abs(ball.y - r.y) < 12) {
        g.rolloversLit[i] = true;
        g.score += 250;
        if (g.rolloversLit.every(Boolean)) {
          g.score += 1500;
          g.rolloverResetIn = 0.9;
        }
      }
    });

    targets.forEach((t, i) => {
      if (!g.down[i] && collide(ball, closest(t, ball.x, ball.y), t.r, 0.45) > 30) hitTarget(g, i);
    });

    flippers.forEach((f, i) => {
      const a = g.angle[i];
      const dx = FLIPPER_LEN * Math.cos(a), dy = FLIPPER_LEN * Math.sin(a);
      const t = Math.max(0, Math.min(1, ((ball.x - f.x) * dx + (ball.y - f.y) * dy) / (FLIPPER_LEN * FLIPPER_LEN)));
      const p = { x: f.x + dx * t, y: f.y + dy * t };
      const r = FLIPPER_R_BASE + (FLIPPER_R_TIP - FLIPPER_R_BASE) * t;
      collide(ball, p, r, 0.3, -omega[i] * (p.y - f.y), omega[i] * (p.x - f.x));
    });

    if (ball.y > 815) drain(g);
  }

  function advance(g, seconds) {
    for (let n = Math.round(seconds / STEP); n > 0; n--) tick(g, STEP);
  }

  return { newGame, advance, walls, rolloverGuides, rollovers, gate, slings, bumpers, targets, flippers, legs, BALL_R, FLIPPER_LEN, FLIPPER_R, FLIPPER_R_BASE, FLIPPER_R_TIP };
})();
if (typeof module !== 'undefined') module.exports = Table;
