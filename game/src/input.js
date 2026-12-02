// Ember Ridge Grand Prix — input: keyboard driving plus mouse buttons.
// Arrow keys / WASD steer and pedal; Space brakes; R restarts a finished race; Enter starts.
// Mouse clicks land on the on-screen buttons (start, restart, mute) drawn by render.js.

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  brake: ['Space'],
  restart: ['KeyR'],
  start: ['Enter'],
};

export class Input {
  constructor() {
    this.pressed = new Set();
    this.clicked = null;
    this.onKey = (event) => {
      if (KEYS.brake.includes(event.code)) event.preventDefault();
      if (event.type === 'keydown') this.pressed.add(event.code);
      else this.pressed.delete(event.code);
    };
    this.onMouse = (event) => {
      const rect = event.currentTarget.getBoundingClientRect();
      this.clicked = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    this.onBlur = () => this.pressed.clear();
  }

  attach(canvas) {
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKey);
    window.addEventListener('blur', this.onBlur);
    canvas.addEventListener('click', this.onMouse);
  }

  held(action) {
    return KEYS[action].some((code) => this.pressed.has(code));
  }

  /** Driving input for this frame: steering -1..1, throttle 0..1, brake 0..1. */
  driving() {
    const left = this.held('left') ? 1 : 0;
    const right = this.held('right') ? 1 : 0;
    const up = this.held('up') ? 1 : 0;
    const down = this.held('down') ? 1 : 0;
    const brake = this.held('brake') ? 1 : 0;
    return { steer: right - left, throttle: up, brake: Math.max(down, brake) };
  }

  /** The mouse click since the last frame, if any (consumed once). */
  takeClick() {
    const click = this.clicked;
    this.clicked = null;
    return click;
  }

  /** True while any key that starts the race is held. */
  startPressed() {
    return this.held('start') || this.held('up');
  }

  restartPressed() {
    return this.held('restart') || this.held('start');
  }
}
