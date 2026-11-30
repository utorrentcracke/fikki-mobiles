// One set of intentions for the whole game: the keys, the joystick and the
// on-screen action button all write into this object, and the scene reads it.
//
// Looking around is a drag on the canvas. A drag that never became a drag — a
// tap — is the action, which is what makes the world playable with a mouse and
// with a finger alike.

import { unlockAudio } from './audio.js';

const KEY_MOVE = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
};

export class PlayerInput {
  constructor(lookTarget) {
    this.target = lookTarget;

    this.keys = new Set();
    this.stick = { x: 0, y: 0 };

    this.lookDx = 0;
    this.lookDy = 0;

    this.actionQueued = false;
    this.jumpQueued = false;
    this.restartQueued = false;
    this.inventoryQueued = false;
    this.escapeQueued = false;
    this.running = false;
    this.micHeld = false;
    this.chatQueued = false;
    this.lampQueued = false;
    this.placeQueued = false;
    this.viewQueued = false;

    this.dragId = null;
    this.lastX = 0;
    this.lastY = 0;
    this.dragMoved = 0;
    this.dragStart = 0;

    this.onPointerDown = (event) => {
      if (this.dragId !== null) return;
      unlockAudio();
      this.dragId = event.pointerId;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      this.dragMoved = 0;
      this.dragStart = performance.now();
      try {
        this.target.setPointerCapture(event.pointerId);
      } catch (error) {
        // A capture is a nicety; losing it only costs a drag that leaves.
      }
    };

    this.onPointerMove = (event) => {
      if (event.pointerId !== this.dragId) return;
      const dx = event.clientX - this.lastX;
      const dy = event.clientY - this.lastY;
      this.lastX = event.clientX;
      this.lastY = event.clientY;
      this.dragMoved += Math.abs(dx) + Math.abs(dy);
      this.lookDx += dx;
      this.lookDy += dy;
    };

    this.onPointerUp = (event) => {
      if (event.pointerId !== this.dragId) return;
      this.dragId = null;
      const quick = performance.now() - this.dragStart < 400;
      if (this.dragMoved < 12 && quick) this.actionQueued = true;
    };

    this.onKeyDown = (event) => {
      unlockAudio();
      const direction = KEY_MOVE[event.code];
      if (direction) {
        this.keys.add(direction);
        event.preventDefault();
        return;
      }
      if (event.code === 'Space') {
        if (!event.repeat) this.jumpQueued = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'Enter' || event.code === 'KeyE') {
        if (!event.repeat) this.actionQueued = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'KeyT') {
        if (!event.repeat) this.chatQueued = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
        this.running = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'KeyI') {
        if (!event.repeat) this.inventoryQueued = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'KeyL') {
        if (!event.repeat) this.lampQueued = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'KeyF') {
        if (!event.repeat) this.placeQueued = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'KeyV') {
        if (!event.repeat) this.viewQueued = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'Escape') {
        if (!event.repeat) this.escapeQueued = true;
        event.preventDefault();
        return;
      }
      if (event.code === 'KeyR') {
        if (!event.repeat) this.restartQueued = true;
        event.preventDefault();
      }
    };

    this.onKeyUp = (event) => {
      const direction = KEY_MOVE[event.code];
      if (direction) this.keys.delete(direction);
      if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') this.running = false;
    };

    // A key held while the page loses focus never sends its keyup, and stays
    // down for ever otherwise.
    this.onBlur = () => {
      this.keys.clear();
      this.running = false;
      this.micHeld = false;
      this.setStick(0, 0);
    };

    this.target.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  /// The joystick's position, -1..1, y positive forward.
  setStick(x, y) {
    this.stick.x = x;
    this.stick.y = y;
  }

  /// -1..1 on both axes: x to the right, y forward.
  move() {
    let x = 0;
    let y = 0;
    if (this.keys.has('left')) x -= 1;
    if (this.keys.has('right')) x += 1;
    if (this.keys.has('up')) y += 1;
    if (this.keys.has('down')) y -= 1;

    x += this.stick.x;
    y += this.stick.y;

    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    return { x, y };
  }

  consumeLook() {
    const dx = this.lookDx;
    const dy = this.lookDy;
    this.lookDx = 0;
    this.lookDy = 0;
    return { dx, dy };
  }

  consumeAction() {
    const queued = this.actionQueued;
    this.actionQueued = false;
    return queued;
  }

  consumeJump() {
    const queued = this.jumpQueued;
    this.jumpQueued = false;
    return queued;
  }

  /// Sprinting: Shift held, or the run button pressed.
  isRunning() {
    return this.running;
  }

  setRun(active) {
    this.running = Boolean(active);
  }

  pressJump() {
    unlockAudio();
    this.jumpQueued = true;
  }

  consumeRestart() {
    const queued = this.restartQueued;
    this.restartQueued = false;
    return queued;
  }

  /// Held while talking (the M key), or false.
  consumeChat() {
    const queued = this.chatQueued;
    this.chatQueued = false;
    return queued;
  }

  consumeInventory() {
    const queued = this.inventoryQueued;
    this.inventoryQueued = false;
    return queued;
  }

  /// The lamp: one press to light it, another to put it out.
  consumeLamp() {
    const queued = this.lampQueued;
    this.lampQueued = false;
    return queued;
  }

  /// Putting down a wall or a trap.
  consumePlace() {
    const queued = this.placeQueued;
    this.placeQueued = false;
    return queued;
  }

  /// First person, or the view from behind your own skin.
  consumeView() {
    const queued = this.viewQueued;
    this.viewQueued = false;
    return queued;
  }

  consumeEscape() {
    const queued = this.escapeQueued;
    this.escapeQueued = false;
    return queued;
  }

  /// The on-screen action button.
  pressAction() {
    unlockAudio();
    this.actionQueued = true;
  }

  clear() {
    this.keys.clear();
    this.lampQueued = false;
    this.placeQueued = false;
    this.viewQueued = false;
    this.stick.x = 0;
    this.stick.y = 0;
    this.lookDx = 0;
    this.lookDy = 0;
    this.actionQueued = false;
    this.jumpQueued = false;
    this.restartQueued = false;
    this.inventoryQueued = false;
    this.escapeQueued = false;
    this.running = false;
    this.micHeld = false;
    this.chatQueued = false;
  }

  dispose() {
    this.target.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}
