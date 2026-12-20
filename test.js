const test = require('node:test');
const assert = require('node:assert');
const Table = require('./table.js');

function launch(g, hold) {
  g.input.plunge = true;
  Table.advance(g, hold);
  g.input.plunge = false;
  Table.advance(g, 0.01);
}

test('a full plunge gets the ball out of the shooter lane', () => {
  const g = Table.newGame();
  launch(g, 1);
  let left = false;
  for (let i = 0; i < 300 && !left; i++) {
    Table.advance(g, 0.01);
    left = g.ball && g.ball.x < 340;
  }
  assert.ok(left);
});

test('a flipper sends the ball up the table', () => {
  const g = Table.newGame();
  g.ball = { x: 145, y: 705, vx: 0, vy: 0 };
  Table.advance(g, 0.05);
  g.input.left = true;
  let top = 800;
  for (let i = 0; i < 100; i++) {
    Table.advance(g, 0.01);
    top = Math.min(top, g.ball.y);
  }
  assert.ok(top < 450, `only reached y=${top}`);
});

test('a ball sliding down either side wall is turned away from the outlane', () => {
  for (const x of [22, 348]) {
    const g = Table.newGame();
    g.ball = { x, y: 450, vx: 0, vy: 300 };
    for (let i = 0; i < 200 && g.ball.y < 640; i++) Table.advance(g, 0.01);
    assert.ok(g.ball.x > 40 && g.ball.x < 330, `went down the outlane at x=${g.ball.x}`);
  }
});

test('hitting the last target moves the ship to the next leg', () => {
  const g = Table.newGame();
  g.down = [true, true, false];
  g.ball = { x: 60, y: 398, vx: -500, vy: 0 };
  Table.advance(g, 0.2);
  assert.strictEqual(g.leg, 1);
  assert.strictEqual(g.score, 5500);
});

test('random play: the ball stays on the table, never sticks, and every game ends', () => {
  let seed = 1;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const reached = [0, 0, 0, 0, 0];
  for (let game = 0; game < 40; game++) {
    const g = Table.newGame();
    let still = 0;
    for (let t = 0; !g.over; t += 0.05) {
      assert.ok(t < 900, `game ${game} never ended, ball at ${JSON.stringify(g.ball)}`);
      const inLane = g.ball.x > 360 && g.ball.y > 755;
      g.input.plunge = inLane && !g.input.plunge;
      if (g.input.plunge) Table.advance(g, random());
      g.input.left = random() < 0.25;
      g.input.right = random() < 0.25;
      Table.advance(g, 0.05);
      if (!g.ball) break;
      const { x, y, vx, vy } = g.ball;
      const inside = x > 10 && x < 390 && y < 830 && (y >= 200 || Math.hypot(x - 200, y - 200) < 190);
      assert.ok(inside, `game ${game}: ball left the table at ${x},${y}`);
      still = !inLane && y < 690 && Math.hypot(vx, vy) < 5 ? still + 1 : 0;
      assert.ok(still < 40, `game ${game}: ball stuck at ${x},${y}`);
    }
    reached[g.leg]++;
  }
  console.log('games ending on each leg:', reached.join(' '));
});
