// The match: ten players, one ball, a clock and the rules. No drawing and no browser in
// here: step() advances one fixed step and returns what happened as bit flags, so the caller
// can react (sounds, announcements) without the world knowing about screens. Every random
// choice comes from the seeded generator, so the same seed always plays the same match.

import { AI, BALL, FORMATION, GOAL_DEPTH, GOAL_HEIGHT, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';

export const EVENT_KICK = 1;
export const EVENT_BOUNCE = 2;
export const EVENT_GOAL = 4;
export const EVENT_OVER = 8;
export const EVENT_WHISTLE = 16;
export const EVENT_RESTART = 32;

export const PHASE_TITLE = 'title';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_RESTART = 'restart';
export const PHASE_OVER = 'over';

const GOAL_TOP = PITCH.y + (PITCH.height - GOAL_HEIGHT) / 2;
const GOAL_BOTTOM = GOAL_TOP + GOAL_HEIGHT;
const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a team's formation spot lands on the pitch (away is mirrored). */
function formationSpot(team, index) {
  const spot = FORMATION[index];
  const fx = team === 'home' ? spot.x : 1 - spot.x;
  return {
    x: PITCH.x + fx * PITCH.width,
    y: PITCH.y + spot.y * PITCH.height,
  };
}

export function createWorld(random) {
  const players = [];
  for (const team of ['home', 'away']) {
    for (let index = 0; index < 5; index += 1) {
      const spot = formationSpot(team, index);
      players.push({
        team,
        index,
        role: FORMATION[index].role,
        number: index + 1,
        x: spot.x,
        y: spot.y,
        vx: 0,
        vy: 0,
        faceX: team === 'home' ? 1 : -1,
        faceY: 0,
        homeX: spot.x,
        homeY: spot.y,
        kickTimer: 0,
        thinkTimer: random() * 0.2,
        targetX: spot.x,
        targetY: spot.y,
      });
    }
  }
  const ball = { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, lastTouch: 'home' };
  const state = {
    players,
    ball,
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    phase: PHASE_TITLE,
    phaseTimer: 0,
    countdown: 3,
    message: '',
    messageTeam: null,
    scorer: null,
    activeIndex: 3,
    owner: null,
    restartKind: '',
    restartTeam: 'home',
    shots: { home: 0, away: 0 },
    elapsed: 0,
  };

  function resetPositions(kickoffTeam) {
    for (const player of players) {
      const spot = formationSpot(player.team, player.index);
      player.x = spot.x;
      player.y = spot.y;
      player.vx = 0;
      player.vy = 0;
      player.faceX = player.team === 'home' ? 1 : -1;
      player.faceY = 0;
      player.kickTimer = 0;
      player.targetX = spot.x;
      player.targetY = spot.y;
    }
    ball.x = CENTRE.x;
    ball.y = CENTRE.y;
    ball.vx = 0;
    ball.vy = 0;
    ball.lastTouch = kickoffTeam;
    state.owner = kickoffTeam === 'home' ? 3 : 8;
    state.activeIndex = kickoffTeam === 'home' ? 3 : 3;
  }

  function reset() {
    state.score.home = 0;
    state.score.away = 0;
    state.clock = MATCH_SECONDS;
    state.elapsed = 0;
    state.phase = PHASE_TITLE;
    state.phaseTimer = 0;
    state.countdown = 3;
    state.message = '';
    state.messageTeam = null;
    state.scorer = null;
    state.shots.home = 0;
    state.shots.away = 0;
    resetPositions('home');
  }

  function startCountdown() {
    state.phase = PHASE_COUNTDOWN;
    state.phaseTimer = 0;
    state.countdown = 3;
    state.message = '';
  }

  function goalFor(team) {
    state.score[team] += 1;
    state.scorer = team;
    state.message = 'GOAL!';
    state.messageTeam = team;
    state.phase = PHASE_GOAL;
    state.phaseTimer = 0;
    ball.vx = 0;
    ball.vy = 0;
    state.owner = null;
  }

  function outOfBounds() {
    const b = ball;
    if (b.x < PITCH.x || b.x > PITCH.x + PITCH.width) {
      const inMouth = b.y > GOAL_TOP && b.y < GOAL_BOTTOM;
      if (inMouth) {
        goalFor(b.x < PITCH.x ? 'away' : 'home');
        return EVENT_GOAL;
      }
      state.restartKind = 'GOAL KICK';
      state.restartTeam = b.x < PITCH.x ? 'home' : 'away';
      state.message = 'GOAL KICK';
      state.messageTeam = state.restartTeam;
      state.phase = PHASE_RESTART;
      state.phaseTimer = 0;
      state.owner = null;
      b.vx = 0;
      b.vy = 0;
      b.x = clamp(b.x, PITCH.x + 40, PITCH.x + PITCH.width - 40);
      b.y = clamp(b.y, PITCH.y + 60, PITCH.y + PITCH.height - 60);
      return EVENT_RESTART;
    }
    if (b.y < PITCH.y || b.y > PITCH.y + PITCH.height) {
      state.restartKind = 'THROW-IN';
      state.restartTeam = ball.lastTouch === 'home' ? 'away' : 'home';
      state.message = 'THROW-IN';
      state.messageTeam = state.restartTeam;
      state.phase = PHASE_RESTART;
      state.phaseTimer = 0;
      state.owner = null;
      b.vx = 0;
      b.vy = 0;
      b.x = clamp(b.x, PITCH.x + 40, PITCH.x + PITCH.width - 40);
      b.y = b.y < PITCH.y ? PITCH.y + 8 : PITCH.y + PITCH.height - 8;
      return EVENT_RESTART;
    }
    return 0;
  }

  /** Kick the ball from `player` toward (tx, ty) with the given power. */
  function kickBall(player, tx, ty, power) {
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * power;
    ball.vy = (dy / len) * power;
    ball.lastTouch = player.team;
    state.owner = null;
    player.kickTimer = PLAYER.kickCooldown;
    return EVENT_KICK;
  }

  function shootAtGoal(player) {
    const goalX = player.team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    const spread = (random() - 0.5) * GOAL_HEIGHT * 1.0;
    state.shots[player.team] += 1;
    return kickBall(player, goalX, CENTRE.y + spread, BALL.shootPower);
  }

  function passToMate(player) {
    let best = null;
    let bestScore = -Infinity;
    const attackX = player.team === 'home' ? 1 : -1;
    for (const mate of players) {
      if (mate.team !== player.team || mate === player) continue;
      const forward = (mate.x - player.x) * attackX;
      const dist = distance(player.x, player.y, mate.x, mate.y);
      const score = forward * 1.4 - dist * 0.4 + random() * 60;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    if (best === null) return 0;
    return kickBall(player, best.x, best.y, BALL.passPower);
  }

  /** One AI decision for a player who has the ball. */
  function aiWithBall(player) {
    const goalX = player.team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
    const goalDist = distance(player.x, player.y, goalX, CENTRE.y);
    const nearestFoe = nearestOpponent(player);
    const pressed = nearestFoe !== null && distance(player.x, player.y, nearestFoe.x, nearestFoe.y) < 70;
    if (goalDist < AI.shootRange || pressed) {
      if (goalDist < AI.shootRange && random() < 0.5) return shootAtGoal(player);
      return passToMate(player);
    }
    return 0;
  }

  function nearestOpponent(player) {
    let best = null;
    let bestDist = Infinity;
    for (const other of players) {
      if (other.team === player.team) continue;
      const d = distance(player.x, player.y, other.x, other.y);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return best;
  }

  function nearestToBall(team) {
    let best = null;
    let bestDist = Infinity;
    for (const player of players) {
      if (player.team !== team) continue;
      const d = distance(player.x, player.y, ball.x, ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    return best;
  }

  /** Where an AI player without the ball wants to be. */
  function aiTarget(player) {
    const owner = state.owner === null ? null : players[state.owner];
    const myTeamHasBall = owner !== null && owner.team === player.team;
    const ballX = ball.x;
    const ballY = ball.y;
    if (player.role === 'GK') {
      const goalX = player.team === 'home' ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
      const charge = owner === null && distance(ballX, ballY, player.x, player.y) < 130;
      return {
        x: charge ? ballX : goalX,
        y: charge ? ballY : clamp(ballY, GOAL_TOP + 14, GOAL_BOTTOM - 14),
      };
    }
    const shift = (ballX - CENTRE.x) * 0.35;
    const spotX = clamp(player.homeX + shift, PITCH.x + 30, PITCH.x + PITCH.width - 30);
    const spotY = clamp(player.homeY + (ballY - CENTRE.y) * 0.3, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    if (myTeamHasBall) {
      // Support: push up, spread wide of the carrier.
      const forward = player.team === 'home' ? 70 : -70;
      return { x: clamp(spotX + forward, PITCH.x + 30, PITCH.x + PITCH.width - 30), y: spotY };
    }
    const nearest = nearestToBall(player.team);
    if (nearest === player && distance(player.x, player.y, ballX, ballY) < AI.pressRadius) {
      return { x: ballX, y: ballY };
    }
    // Fall back toward our own goal, between the ball and the goal.
    const goalX = player.team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
    return {
      x: clamp(spotX * 0.6 + goalX * 0.4 + (ballX - CENTRE.x) * 0.2, PITCH.x + 30, PITCH.x + PITCH.width - 30),
      y: spotY,
    };
  }

  function movePlayer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.hypot(dx, dy);
    const wantX = len > 4 ? (dx / len) * speed : 0;
    const wantY = len > 4 ? (dy / len) * speed : 0;
    player.vx += (wantX - player.vx) * Math.min(1, PLAYER.accel * dt / Math.max(1, Math.abs(wantX - player.vx) + 60));
    player.vy += (wantY - player.vy) * Math.min(1, PLAYER.accel * dt / Math.max(1, Math.abs(wantY - player.vy) + 60));
    if (len > 4) {
      player.faceX = dx / len;
      player.faceY = dy / len;
    }
    player.x = clamp(player.x + player.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
    player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  }

  function dribbleBall(player) {
    const ahead = 22;
    ball.x = player.x + player.faceX * ahead;
    ball.y = player.y + player.faceY * ahead;
    ball.vx = player.vx;
    ball.vy = player.vy;
  }

  function stepBall(dt) {
    let events = 0;
    if (state.owner !== null) {
      dribbleBall(players[state.owner]);
      return events;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const decay = Math.exp(-BALL.friction * dt);
    ball.vx *= decay;
    ball.vy *= decay;
    if (Math.hypot(ball.vx, ball.vy) < BALL.stopSpeed) {
      ball.vx = 0;
      ball.vy = 0;
    }
    // Posts: four small circles at the mouth corners bounce the ball back.
    for (const postY of [GOAL_TOP, GOAL_BOTTOM]) {
      for (const postX of [PITCH.x, PITCH.x + PITCH.width]) {
        const dx = ball.x - postX;
        const dy = ball.y - postY;
        const d = Math.hypot(dx, dy);
        if (d > 0 && d < BALL.radius + 5) {
          const nx = dx / d;
          const ny = dy / d;
          const dot = ball.vx * nx + ball.vy * ny;
          if (dot < 0) {
            ball.vx -= 2 * dot * nx;
            ball.vy -= 2 * dot * ny;
            ball.vx *= 0.7;
            ball.vy *= 0.7;
            ball.x = postX + nx * (BALL.radius + 5);
            ball.y = postY + ny * (BALL.radius + 5);
            events |= EVENT_BOUNCE;
          }
        }
      }
    }
    events |= outOfBounds();
    return events;
  }

  function tryControl(player) {
    if (state.owner !== null || player.kickTimer > 0) return;
    const d = distance(player.x, player.y, ball.x, ball.y);
    const speed = Math.hypot(ball.vx, ball.vy);
    if (d < PLAYER.radius + BALL.radius + 4) {
      if (speed < 430 || player.role === 'GK') {
        state.owner = players.indexOf(player);
        ball.lastTouch = player.team;
        ball.vx = player.vx;
        ball.vy = player.vy;
      } else {
        // A hard shot deflects off the player instead of being trapped.
        const nx = (ball.x - player.x) / (d || 1);
        const ny = (ball.y - player.y) / (d || 1);
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 1.6 * dot * nx;
          ball.vy -= 1.6 * dot * ny;
          ball.vx *= 0.6;
          ball.vy *= 0.6;
          ball.lastTouch = player.team;
        }
      }
    }
  }

  /**
   * One fixed step. `input` drives the home side's active player: {mx, my} movement,
   * {kick} one-shot {kind: 'shoot'|'pass', x, y}, {sprint}. With `autopilot` set, the home
   * side is AI-driven too (screenshot scenes and attract mode). Returns event flags.
   */
  function step(dt, input, autopilot) {
    let events = 0;
    for (const player of players) {
      if (player.kickTimer > 0) player.kickTimer = Math.max(0, player.kickTimer - dt);
    }

    if (state.phase === PHASE_TITLE) {
      // Attract mode: the ball rolls gently, players hold formation.
      state.phaseTimer += dt;
      for (const player of players) movePlayer(player, player.homeX, player.homeY, PLAYER.runSpeed * 0.5, dt);
      return events;
    }

    if (state.phase === PHASE_COUNTDOWN) {
      state.phaseTimer += dt;
      const count = 3 - Math.floor(state.phaseTimer / 0.7);
      state.countdown = Math.max(0, count);
      if (state.phaseTimer >= 2.1) {
        state.phase = PHASE_PLAY;
        state.phaseTimer = 0;
        state.message = '';
        events |= EVENT_WHISTLE;
      }
      return events;
    }

    if (state.phase === PHASE_GOAL) {
      state.phaseTimer += dt;
      for (const player of players) movePlayer(player, player.homeX, player.homeY, PLAYER.runSpeed * 0.4, dt);
      if (state.phaseTimer >= AI.celebrateSeconds) {
        resetPositions(state.scorer === 'home' ? 'away' : 'home');
        state.message = '';
        state.phase = PHASE_PLAY;
        state.phaseTimer = 0;
      }
      return events;
    }

    if (state.phase === PHASE_RESTART) {
      state.phaseTimer += dt;
      if (state.phaseTimer >= AI.restartSeconds) {
        const taker = nearestToBall(state.restartTeam);
        if (taker !== null) {
          taker.x = clamp(ball.x, PITCH.x + 40, PITCH.x + PITCH.width - 40);
          taker.y = clamp(ball.y, PITCH.y + 40, PITCH.y + PITCH.height - 40);
          state.owner = players.indexOf(taker);
          ball.x = taker.x + (taker.team === 'home' ? 22 : -22);
          ball.y = taker.y;
        }
        state.message = '';
        state.phase = PHASE_PLAY;
        state.phaseTimer = 0;
        events |= EVENT_WHISTLE;
      }
      return events;
    }

    if (state.phase === PHASE_OVER) return events;

    // PHASE_PLAY
    state.elapsed += dt;
    state.clock = Math.max(0, MATCH_SECONDS - state.elapsed);
    if (state.clock <= 0) {
      state.phase = PHASE_OVER;
      state.phaseTimer = 0;
      state.message = 'FULL TIME';
      state.owner = null;
      return events | EVENT_OVER | EVENT_WHISTLE;
    }

    const human = players[state.activeIndex];
    const owner = state.owner === null ? null : players[state.owner];

    for (let index = 0; index < players.length; index += 1) {
      const player = players[index];
      const isHuman = !autopilot && index === state.activeIndex && player.team === 'home';
      if (isHuman) {
        const speed = input.sprint ? PLAYER.sprintSpeed : PLAYER.runSpeed;
        const mx = input.mx || 0;
        const my = input.my || 0;
        const len = Math.hypot(mx, my) || 1;
        const wantX = (mx / len) * speed * (mx !== 0 || my !== 0 ? 1 : 0);
        const wantY = (my / len) * speed * (mx !== 0 || my !== 0 ? 1 : 0);
        player.vx += (wantX - player.vx) * Math.min(1, 10 * dt);
        player.vy += (wantY - player.vy) * Math.min(1, 10 * dt);
        if (mx !== 0 || my !== 0) {
          player.faceX = mx / len;
          player.faceY = my / len;
        }
        player.x = clamp(player.x + player.vx * dt, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
        player.y = clamp(player.y + player.vy * dt, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
        if (input.kick && (state.owner === index || distance(player.x, player.y, ball.x, ball.y) < PLAYER.kickReach + 12)) {
          if (state.owner !== index) state.owner = null;
          if (input.kick.kind === 'shoot') events |= shootAtGoal(player);
          else events |= kickBall(player, input.kick.x, input.kick.y, BALL.passPower);
        }
        continue;
      }
      // AI: think in short bursts, then run at the chosen target.
      player.thinkTimer -= dt;
      if (player.thinkTimer <= 0) {
        player.thinkTimer = 0.12 + random() * 0.1;
        if (state.owner === index) {
          const ev = aiWithBall(player);
          events |= ev;
          // The carrier's target: toward the opponent goal with a little wander.
          const goalX = player.team === 'home' ? PITCH.x + PITCH.width - 60 : PITCH.x + 60;
          player.targetX = goalX;
          player.targetY = CENTRE.y + (random() - 0.5) * 160;
        } else {
          const target = aiTarget(player);
          player.targetX = target.x;
          player.targetY = target.y;
        }
      }
      const speed = player.role === 'GK' ? AI.keeperSpeed : PLAYER.runSpeed;
      if (state.owner === index) {
        // The carrier dribbles toward its chosen target.
        movePlayer(player, player.targetX, player.targetY, speed * 0.9, dt);
      } else {
        movePlayer(player, player.targetX, player.targetY, speed, dt);
      }
    }

    // The ball carrier drags the ball; a loose ball rolls and can be won.
    events |= stepBall(dt);
    for (const player of players) tryControl(player);

    // Re-pick the human's active player: nearest Foxes player to the ball.
    if (!autopilot) {
      const nearest = nearestToBall('home');
      if (nearest !== null) state.activeIndex = players.indexOf(nearest);
    }
    return events;
  }

  reset();
  return { state, reset, resetPositions, startCountdown, step };
}
