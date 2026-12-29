import type { Vec2 } from '../world/homeWorld';

/**
 * Combines virtual joystick and keyboard input into one movement axis.
 * Keyboard: arrows or WASD. Joystick: set from the touch UI.
 */

const KEY_AXES: Record<string, Vec2> = {
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
};

export class InputState {
  private joy: Vec2 = { x: 0, y: 0 };
  private keys = new Set<string>();

  setJoystick(v: Vec2): void {
    this.joy = v;
  }

  /** Current movement axis, clamped to a unit circle. */
  axis(): Vec2 {
    let x = this.joy.x;
    let y = this.joy.y;
    for (const code of this.keys) {
      const k = KEY_AXES[code];
      if (k) {
        x += k.x;
        y += k.y;
      }
    }
    const len = Math.hypot(x, y);
    if (len > 1) return { x: x / len, y: y / len };
    return { x, y };
  }

  /** Binds keyboard listeners. Returns a cleanup function. `onInteract` fires on E or Enter. */
  bindKeyboard(target: Window, onInteract: () => void): () => void {
    const isTyping = (t: EventTarget | null) => t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
    const down = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return;
      if (KEY_AXES[e.code]) {
        this.keys.add(e.code);
        e.preventDefault();
      } else if ((e.code === 'KeyE' || e.code === 'Enter') && !e.repeat && !document.querySelector('.overlay')) {
        onInteract();
      }
    };
    const up = (e: KeyboardEvent) => this.keys.delete(e.code);
    const blur = () => this.keys.clear();
    target.addEventListener('keydown', down);
    target.addEventListener('keyup', up);
    target.addEventListener('blur', blur);
    return () => {
      target.removeEventListener('keydown', down);
      target.removeEventListener('keyup', up);
      target.removeEventListener('blur', blur);
      this.keys.clear();
    };
  }
}
