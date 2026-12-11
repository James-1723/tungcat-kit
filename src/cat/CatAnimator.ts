import { CAT_A_ANIMATIONS, type ActionId, type Animation, type Frame } from '../sprites/catA';

export interface PlayOptions {
  loop?: boolean;
  onFrame?: (index: number) => void;
  onEnd?: () => void;
}

export class CatAnimator {
  private animations: Readonly<Record<ActionId, Animation>>;
  private current: ActionId;
  private index: number;
  private elapsed: number;
  private loop: boolean;
  private held: boolean;
  private finished: boolean;
  private onFrame?: (index: number) => void;
  private onEnd?: () => void;
  private generation: number;

  constructor(animations?: Readonly<Record<ActionId, Animation>>) {
    this.animations = animations ?? CAT_A_ANIMATIONS;
    this.current = 'idle';
    this.index = 0;
    this.elapsed = 0;
    this.loop = false;
    this.held = false;
    this.finished = false;
    this.onFrame = undefined;
    this.onEnd = undefined;
    this.generation = 0;
  }

  get action(): ActionId {
    return this.current;
  }

  get frameIndex(): number {
    return this.index;
  }

  get isHeld(): boolean {
    return this.held;
  }

  get isFinished(): boolean {
    return this.finished;
  }

  play(action: ActionId, opts?: PlayOptions): void {
    this.generation++;
    this.current = action;
    this.index = 0;
    this.elapsed = 0;
    this.loop = opts?.loop ?? false;
    this.held = false;
    this.finished = false;
    this.onFrame = opts?.onFrame;
    this.onEnd = opts?.onEnd;
    this.onFrame?.(0);
  }

  hold(action: ActionId, index: number): void {
    this.generation++;
    this.current = action;
    const maxIndex = (this.animations[action]?.frames.length ?? 1) - 1;
    this.index = Math.max(0, Math.min(index, maxIndex));
    this.elapsed = 0;
    this.loop = false;
    this.held = true;
    this.finished = false;
    this.onFrame = undefined;
    this.onEnd = undefined;
  }

  update(dtMs: number): void {
    if (this.held || this.finished || dtMs <= 0) return;
    const gen = this.generation;
    const { durations } = this.animations[this.current];
    this.elapsed += dtMs;
    while (this.elapsed >= (durations[this.index] ?? Infinity)) {
      this.elapsed -= durations[this.index] ?? 0;
      if (this.index + 1 < durations.length) {
        this.index++;
      } else if (this.loop) {
        this.index = 0;
      } else {
        this.finished = true;
        this.elapsed = 0;
        this.onEnd?.();
        return;
      }
      this.onFrame?.(this.index);
      if (gen !== this.generation) return;
    }
  }

  /** 距離下一次換格還有幾毫秒；held 或已播完 → Infinity（不會再自己換格）。 */
  msUntilNextFrame(): number {
    if (this.held || this.finished) return Infinity;
    const d = this.animations[this.current]?.durations[this.index] ?? Infinity;
    return Math.max(0, d - this.elapsed);
  }

  currentFrame(): Frame {
    const frame = this.animations[this.current]?.frames[this.index];
    if (!frame) {
      throw new Error(`Frame not found: action=${this.current}, index=${this.index}`);
    }
    return frame;
  }
}
