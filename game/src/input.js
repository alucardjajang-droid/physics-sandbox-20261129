// input.js — mouse + keyboard + toolbar. The toolbar is DOM (readable in
// screenshots); the canvas handles placement, dragging and the ghost preview.

import { makeBall, makeBlock, makePlank, makeWheel, makeEgg, makeAnchor, makeRope, addPart, removePart, pickPart, nearestParticle } from './parts.js';
import { VIEW_W, VIEW_H } from './world.js';

export const TOOLS = ['block', 'plank', 'ball', 'wheel', 'rope', 'egg', 'grab', 'erase'];

export function createInput(game, canvas) {
  const input = {
    tool: 'plank',
    mouse: { x: 0, y: 0, down: false },
    dragStart: null,       // plank drag start {x, y}
    ropeStart: null,       // rope first anchor particle (or pinned anchor)
    grabbed: null,         // particle held by the grab tool
    ghost: null,
  };
  game.ghost = null;

  const toLogical = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * VIEW_W,
      y: ((e.clientY - rect.top) / rect.height) * VIEW_H,
    };
  };

  function setTool(tool) {
    input.tool = tool;
    input.dragStart = null;
    input.ropeStart = null;
    input.grabbed = null;
    game.ghost = null;
    document.querySelectorAll('#tools button').forEach((b) => {
      b.classList.toggle('active', b.dataset.tool === tool);
    });
  }
  input.setTool = setTool;

  function placeAt(x, y) {
    const physics = game.physics;
    switch (input.tool) {
      case 'block': {
        const part = makeBlock(x, y, 52, (Math.random() - 0.5) * 0.12);
        addPart(physics, part);
        game.parts.push(part);
        game.onPlace(part);
        break;
      }
      case 'ball': {
        const part = makeBall(x, y, 16 + Math.random() * 10);
        addPart(physics, part);
        game.parts.push(part);
        game.onPlace(part);
        break;
      }
      case 'wheel': {
        const part = makeWheel(x, y, 20);
        addPart(physics, part);
        game.parts.push(part);
        game.onPlace(part);
        break;
      }
      case 'egg': {
        const part = makeEgg(x, y);
        addPart(physics, part);
        game.parts.push(part);
        game.onPlace(part);
        break;
      }
      default: break;
    }
  }

  function finishPlank(x, y) {
    const s = input.dragStart;
    if (!s) return;
    let dx = x - s.x, dy = y - s.y;
    const len = Math.hypot(dx, dy);
    if (len < 18) { // a tap: a default horizontal beam
      dx = 50; dy = 0;
    }
    const maxLen = 230;
    const scale = Math.min(1, maxLen / Math.hypot(dx, dy));
    const part = makePlank(s.x, s.y, s.x + dx * scale, s.y + dy * scale, game.physics);
    addPart(game.physics, part);
    game.parts.push(part);
    game.onPlace(part);
  }

  function ropeClick(x, y) {
    const target = nearestParticle(game.parts, x, y, 34);
    const anchor = target || makeAnchor(x, y);
    if (!target) game.physics.addParticle(anchor);
    if (!input.ropeStart) {
      input.ropeStart = anchor;
      game.ghost = { kind: 'rope', x1: anchor.x, y1: anchor.y, x2: x, y2: y };
      return;
    }
    const first = input.ropeStart;
    if (first !== anchor) {
      const part = makeRope(first, anchor);
      addPart(game.physics, part);
      game.parts.push(part);
      game.onPlace(part);
    }
    input.ropeStart = null;
    game.ghost = null;
  }

  canvas.addEventListener('mousedown', (e) => {
    const { x, y } = toLogical(e);
    input.mouse.down = true;
    input.mouse.x = x; input.mouse.y = y;
    if (input.tool === 'plank') {
      input.dragStart = { x, y };
    } else if (input.tool === 'rope') {
      ropeClick(x, y);
    } else if (input.tool === 'grab') {
      input.grabbed = nearestParticle(game.parts, x, y, 40);
    } else if (input.tool === 'erase') {
      const part = pickPart(game.parts, x, y, 30);
      if (part) {
        removePart(game.physics, part, game.parts);
        game.parts = game.parts.filter((p) => p !== part);
        game.onErase(part);
      }
    } else {
      placeAt(x, y);
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    const { x, y } = toLogical(e);
    input.mouse.x = x; input.mouse.y = y;
    if (input.tool === 'plank' && input.dragStart) {
      game.ghost = { kind: 'plank', x1: input.dragStart.x, y1: input.dragStart.y, x2: x, y2: y };
      const weld = nearestParticle(game.parts, x, y, 18);
      if (weld) game.ghost.weld = { x: weld.x, y: weld.y };
    } else if (input.tool === 'rope' && input.ropeStart) {
      game.ghost = { kind: 'rope', x1: input.ropeStart.x, y1: input.ropeStart.y, x2: x, y2: y };
    } else if (input.tool === 'block') {
      game.ghost = { kind: 'block', x, y, size: 52 };
    } else if (input.tool === 'ball') {
      game.ghost = { kind: 'ball', x, y, r: 18 };
    } else if (input.tool === 'wheel') {
      game.ghost = { kind: 'wheel', x, y, r: 20 };
    } else if (input.tool === 'egg') {
      game.ghost = { kind: 'egg', x, y, r: 14 };
    } else {
      game.ghost = null;
    }
  });

  window.addEventListener('mouseup', (e) => {
    input.mouse.down = false;
    if (input.tool === 'plank' && input.dragStart) {
      const { x, y } = toLogical(e);
      finishPlank(x, y);
      input.dragStart = null;
      game.ghost = null;
    }
    input.grabbed = null;
  });

  canvas.addEventListener('mouseleave', () => { game.ghost = null; });

  // Toolbar buttons.
  document.querySelectorAll('#tools button').forEach((b) => {
    b.addEventListener('click', () => setTool(b.dataset.tool));
  });
  document.getElementById('btn-quake').addEventListener('click', () => game.quake());
  document.getElementById('btn-pause').addEventListener('click', () => game.togglePause());
  document.getElementById('btn-gravity').addEventListener('click', () => game.toggleGravity());
  document.getElementById('btn-clear').addEventListener('click', () => game.clearParts());
  document.getElementById('btn-help').addEventListener('click', () => game.showHelp(true));
  document.getElementById('btn-close-help').addEventListener('click', () => game.showHelp(false));

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    const num = parseInt(k, 10);
    if (num >= 1 && num <= TOOLS.length) setTool(TOOLS[num - 1]);
    else if (k === 'q') game.quake();
    else if (k === ' ') { e.preventDefault(); game.togglePause(); }
    else if (k === 'g') game.toggleGravity();
    else if (k === 'c') game.clearParts();
    else if (k === 'r') game.resetScene();
    else if (k === 'h') game.showHelp(!game.helpOpen);
  });

  setTool('plank');
  return input;
}
