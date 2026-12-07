// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 pitch
// is scaled to fit the window and centred, the margin filled with the stands. Floodlit grass
// stripes, chalk lines, two goals with nets, shirt numbers, a gold ring on the player you
// control, and the scoreboard with the clock on top. Text that holds a number is rebuilt only
// when the number changes, so a frame allocates nothing.
import { FIELD, FONT, GOAL_DEPTH, GOAL_HEIGHT, MATCH_SECONDS, PALETTE, PITCH, TEAMS } from './config.js';
import { PHASE_COUNTDOWN, PHASE_GOAL, PHASE_OVER, PHASE_RESTART, PHASE_TITLE } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const GOAL_TOP = PITCH.y + (PITCH.height - GOAL_HEIGHT) / 2;
const GOAL_BOTTOM = GOAL_TOP + GOAL_HEIGHT;
const CENTRE_X = PITCH.x + PITCH.width / 2;
const CENTRE_Y = PITCH.y + PITCH.height / 2;
const STRIPE_COUNT = 10;

/** The crowd: fixed dots, dealt once from a fixed seed so every frame matches. */
const CROWD = (() => {
  const random = createRandom(20261207);
  const dots = [];
  for (let i = 0; i < 520; i += 1) {
    const top = random() < 0.5;
    dots.push({
      x: random() * FIELD.width,
      y: top ? 8 + random() * 52 : FIELD.height - 52 + random() * 44,
      c: ['#e8e4d8', '#c9d4e8', '#e8b4a0', '#a8c8e8', '#d8c9a0'][Math.floor(random() * 5)],
      r: 1.6 + random() * 1.8,
    });
  }
  return dots;
})();

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r < 10 ? '0' : ''}${r}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight = 400) {
    const key = `${size}/${weight}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawStands() {
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const dot of CROWD) {
      context.fillStyle = dot.c;
      context.beginPath();
      context.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.standRoof;
    context.fillRect(0, 0, FIELD.width, 6);
    context.fillRect(0, FIELD.height - 6, FIELD.width, 6);
    // Boards between the crowd and the pitch.
    context.fillStyle = PALETTE.board;
    context.fillRect(PITCH.x - 14, PITCH.y - 14, PITCH.width + 28, 10);
    context.fillRect(PITCH.x - 14, PITCH.y + PITCH.height + 4, PITCH.width + 28, 10);
  }

  function drawPitch() {
    const stripeW = PITCH.width / STRIPE_COUNT;
    for (let i = 0; i < STRIPE_COUNT; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.x + i * stripeW, PITCH.y, stripeW + 1, PITCH.height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(CENTRE_X, PITCH.y);
    context.lineTo(CENTRE_X, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(CENTRE_X, CENTRE_Y, 78, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(CENTRE_X, CENTRE_Y, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      context.strokeRect(Math.min(x0, x0 + dir * 150), CENTRE_Y - 170, 150, 340);
      context.strokeRect(Math.min(x0, x0 + dir * 60), CENTRE_Y - 95, 60, 190);
      context.beginPath();
      context.arc(x0 + dir * 105, CENTRE_Y, 4, 0, Math.PI * 2);
      context.fill();
      context.beginPath();
      context.arc(x0 + dir * 105, CENTRE_Y, 62, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      context.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [PITCH.x, PITCH.y, 0, Math.PI / 2],
      [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2, Math.PI],
      [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI, Math.PI * 1.5],
      [PITCH.x, PITCH.y + PITCH.height, Math.PI * 1.5, Math.PI * 2],
    ]) {
      context.beginPath();
      context.arc(cx, cy, 16, a0, a1);
      context.stroke();
    }
    drawGoal(0);
    drawGoal(1);
  }

  function drawGoal(side) {
    const x0 = side === 0 ? PITCH.x - GOAL_DEPTH : PITCH.x + PITCH.width;
    context.fillStyle = 'rgba(255,255,255,0.10)';
    context.fillRect(x0, GOAL_TOP, GOAL_DEPTH, GOAL_HEIGHT);
    context.strokeStyle = 'rgba(255,255,255,0.5)';
    context.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      context.beginPath();
      context.moveTo(x0, GOAL_TOP + (GOAL_HEIGHT / 5) * i);
      context.lineTo(x0 + GOAL_DEPTH, GOAL_TOP + (GOAL_HEIGHT / 5) * i);
      context.stroke();
    }
    for (let i = 1; i < 3; i += 1) {
      context.beginPath();
      context.moveTo(x0 + (GOAL_DEPTH / 3) * i, GOAL_TOP);
      context.lineTo(x0 + (GOAL_DEPTH / 3) * i, GOAL_BOTTOM);
      context.stroke();
    }
    context.strokeStyle = '#ffffff';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(side === 0 ? PITCH.x : PITCH.x + PITCH.width, GOAL_TOP);
    context.lineTo(x0, GOAL_TOP);
    context.lineTo(x0, GOAL_BOTTOM);
    context.lineTo(side === 0 ? PITCH.x : PITCH.x + PITCH.width, GOAL_BOTTOM);
    context.stroke();
  }

  function drawBall(ball) {
    context.fillStyle = PALETTE.ballShadow;
    context.beginPath();
    context.ellipse(ball.x + 3, ball.y + 5, 10, 4, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#2a2f38';
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = '#2a2f38';
    context.beginPath();
    context.arc(ball.x, ball.y, 3, 0, Math.PI * 2);
    context.fill();
  }

  function drawPlayer(player, active) {
    const team = TEAMS[player.team];
    context.fillStyle = 'rgba(0,0,0,0.30)';
    context.beginPath();
    context.ellipse(player.x + 2, player.y + 9, 14, 5, 0, 0, Math.PI * 2);
    context.fill();
    if (active) {
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 3;
      context.beginPath();
      context.arc(player.x, player.y, 21, 0, Math.PI * 2);
      context.stroke();
    }
    context.fillStyle = team.kit;
    context.beginPath();
    context.arc(player.x, player.y, 15, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = team.dark;
    context.lineWidth = 2.5;
    context.stroke();
    // Facing tick.
    context.strokeStyle = team.dark;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(player.x + player.faceX * 15, player.y + player.faceY * 15);
    context.lineTo(player.x + player.faceX * 20, player.y + player.faceY * 20);
    context.stroke();
    text(String(player.number), player.x, player.y + 5, 14, '#ffffff', 'center', 700);
    if (player.role === 'GK') {
      text('GK', player.x, player.y - 24, 11, PALETTE.muted, 'center', 700);
    }
  }

  function drawScoreboard(state) {
    const w = 460;
    const h = 56;
    const x = (FIELD.width - w) / 2;
    const y = 8;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.strokeRect(x, y, w, h);
    text('FOXES', x + 24, y + 36, 22, TEAMS.home.color, 'left', 800);
    text(String(state.score.home), x + 150, y + 36, 26, PALETTE.text, 'center', 800);
    text(String(state.score.away), x + w - 150, y + 36, 26, PALETTE.text, 'center', 800);
    text('GULLS', x + w - 24, y + 36, 22, TEAMS.away.color, 'right', 800);
    // Clock sits in its own tab above the board.
    context.fillStyle = PALETTE.panel;
    context.fillRect(x + w / 2 - 52, y - 2, 104, 2);
    text(clockText(state.clock), x + w / 2, y + 36, 22, PALETTE.gold, 'center', 800);
    text('EMBERFIELD CUP', x + w / 2, y + 52, 10, PALETTE.muted, 'center', 700);
  }

  function drawBanner(big, small, color) {
    context.fillStyle = 'rgba(8,14,26,0.55)';
    context.fillRect(0, CENTRE_Y - 78, FIELD.width, 156);
    text(big, CENTRE_X, CENTRE_Y + 8, 72, color, 'center', 900);
    if (small) text(small, CENTRE_X, CENTRE_Y + 52, 22, PALETTE.text, 'center', 600);
  }

  function drawHint() {
    text('WASD / arrows — move    Click — pass toward pointer    Space — shoot    Shift — sprint    P — pause    M — mute', CENTRE_X, 662, 14, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const lineH = 32;
    const height = 150 + lines.length * lineH + 64;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 72, 46, accent || PALETTE.text, 'center', 900);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 128 + i * lineH, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.gold, 'center', 700);
  }

  /** Paint one frame: the stands, the pitch, the players and the ball, then the HUD or a panel. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands();
    drawPitch();
    for (const player of state.players) {
      drawPlayer(player, screen === SCREEN_PLAY && state.phase !== PHASE_OVER && player.team === 'home' && state.players.indexOf(player) === state.activeIndex);
    }
    drawBall(state.ball);
    drawScoreboard(state);
    if (state.phase === PHASE_COUNTDOWN) {
      drawBanner(state.countdown > 0 ? String(state.countdown) : 'KICK OFF!', '', PALETTE.text);
    } else if (state.phase === PHASE_GOAL) {
      const team = TEAMS[state.messageTeam || 'home'];
      drawBanner('GOAL!', `${team.name} score — ${state.score.home} : ${state.score.away}`, team.color);
    } else if (state.phase === PHASE_RESTART) {
      drawBanner(state.message, state.restartTeam === 'home' ? 'Foxes to take it' : 'Gulls to take it', PALETTE.text);
    } else if (screen === SCREEN_TITLE) {
      drawPanel(
        'EMBERFIELD CUP',
        [
          'Foxes vs Gulls — five a side under the lights, three minutes, most goals wins.',
          'Move with WASD or the arrow keys. Click to pass toward the pointer,',
          'Space to shoot at goal, Shift to sprint. First to the final whistle takes the cup.',
          best > 0 ? `Best Foxes win yet: ${best} goals clear.` : 'No Foxes win on record yet — make tonight the first.',
        ],
        'Press Space or click to kick off',
      );
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('PAUSED', ['The clock is stopped and the ball is waiting.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER || state.phase === PHASE_OVER) {
      const home = state.score.home;
      const away = state.score.away;
      const verdict = home > away ? 'FOXES WIN THE CUP!' : home < away ? 'GULLS TAKE IT' : 'A DRAW AT EMBERFIELD';
      const accent = home > away ? TEAMS.home.color : home < away ? TEAMS.away.color : PALETTE.text;
      drawPanel(
        'FULL TIME',
        [
          `${verdict}`,
          `Foxes ${home} — ${away} Gulls · shots ${state.shots.home} : ${state.shots.away}`,
          best > 0 ? `Best Foxes win yet: ${best} goals clear.` : 'No Foxes win on record yet.',
        ],
        'Press R or click to play again',
        accent,
      );
    } else {
      drawHint();
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Convert a pointer in canvas CSS pixels to logical pitch coordinates. */
    toField(px, py) {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const cx = (px / rect.width) * canvas.width / ratio;
      const cy = (py / rect.height) * canvas.height / ratio;
      return { x: (cx - view.x) / view.scale, y: (cy - view.y) / view.scale };
    },
  };
}
