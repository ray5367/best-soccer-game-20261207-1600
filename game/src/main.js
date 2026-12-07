// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over. Space (or a click) kicks off
// and shoots; a click during play passes or shoots toward the pointer instead.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BOUNCE, EVENT_GOAL, EVENT_KICK, EVENT_OVER, EVENT_RESTART, EVENT_WHISTLE, PHASE_OVER, PHASE_PLAY } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // The debug handle the screenshot driver reads: the staged screen, the score, the clock.
  window.__game = {
    get state() {
      return scene.screen;
    },
    get score() {
      return { home: world.state.score.home, away: world.state.score.away };
    },
    get time() {
      return world.state.clock;
    },
    get ball() {
      return { x: world.state.ball.x, y: world.state.ball.y };
    },
    get best() {
      return scene.best;
    },
  };
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let pendingClick = null;
  let shootQueued = false;

  // The debug handle the playtest reads: the screen, the score, the clock and the ball.
  window.__game = {
    get state() {
      return screen === SCREEN_TITLE ? 'title' : world.state.phase === PHASE_OVER ? 'over' : world.state.phase === 'countdown' ? 'countdown' : screen;
    },
    get score() {
      return { home: world.state.score.home, away: world.state.score.away };
    },
    get time() {
      return world.state.clock;
    },
    get ball() {
      return { x: world.state.ball.x, y: world.state.ball.y };
    },
    get best() {
      return best;
    },
  };

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.startCountdown();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.whistle();
    announce('Kick off. Foxes versus Gulls, three minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const margin = world.state.score.home - world.state.score.away;
    if (margin > best) {
      best = margin;
      saveBest(best);
    }
    announce(`Full time. Foxes ${world.state.score.home}, Gulls ${world.state.score.away}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_BOUNCE) audio.bounce();
    if (events & EVENT_GOAL) {
      audio.goal();
      announce(`Goal! ${world.state.score.home} : ${world.state.score.away}.`);
    }
    if (events & EVENT_WHISTLE) audio.whistle();
    if (events & EVENT_RESTART) audio.click();
    if (events & EVENT_OVER) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (click !== null) pendingClick = click;
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_PLAY)) {
      startGame();
      return;
    }
    if (pendingClick !== null && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      pendingClick = null;
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) {
      startGame();
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_OVER) {
      startGame();
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_PLAY) {
      // Space during play is a shot at goal.
      shootQueued = true;
    }
  }

  function step() {
    const move = input.move();
    const click = pendingClick;
    pendingClick = null;
    let kick = null;
    if (screen === SCREEN_PLAY && world.state.phase === PHASE_PLAY) {
      if (shootQueued) {
        shootQueued = false;
        kick = { kind: 'shoot', x: 0, y: 0 };
      } else if (click !== null) {
        const field = renderer.toField(click.x, click.y);
        const human = world.state.players[world.state.activeIndex];
        const dist = Math.hypot(field.x - human.x, field.y - human.y);
        kick = { kind: dist > 320 ? 'shoot' : 'pass', x: field.x, y: field.y };
      }
    }
    const events = world.step(STEP, { mx: move.x, my: move.y, sprint: input.sprint(), kick }, false);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        world.step(STEP, { mx: 0, my: 0, sprint: false, kick: null }, true);
        accumulator -= STEP;
      }
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY && world.state.phase !== PHASE_OVER) {
        step();
        accumulator -= STEP;
      }
      if (world.state.phase === PHASE_OVER && screen === SCREEN_PLAY) endGame();
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfield Cup. Foxes versus Gulls. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
