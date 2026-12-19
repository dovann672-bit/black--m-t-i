export interface MobileInputState {
  moveX: number;
  moveY: number;
  fire: boolean;
  aim: boolean;
  reload: boolean;
  heal: boolean;
  interact: boolean;
  sprint: boolean;
  crouch: boolean;
  lookX: number;
  lookY: number;
}

export class Input {
  readonly keys = new Set<string>();
  readonly mouseButtons = new Set<number>();
  readonly isTouchDevice: boolean;
  pointerLocked = false;
  mouseDeltaX = 0;
  mouseDeltaY = 0;
  wheelDelta = 0;
  mobile: MobileInputState = {
    moveX: 0,
    moveY: 0,
    fire: false,
    aim: false,
    reload: false,
    heal: false,
    interact: false,
    sprint: false,
    crouch: false,
    lookX: 0,
    lookY: 0,
  };
  onPointerLockChange: ((locked: boolean) => void) | null = null;
  onFirstGesture: (() => void) | null = null;

  private readonly canvas: HTMLCanvasElement;
  private readonly pressed = new Set<string>();
  private readonly mousePressed = new Set<number>();
  private lookPointerId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;
  private disposed = false;
  private readonly listeners: Array<[EventTarget, string, EventListener]> = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const coarsePrimary = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    const fineAny = typeof window !== 'undefined' && window.matchMedia('(any-pointer: fine)').matches;
    const hoverNone = typeof window !== 'undefined' && window.matchMedia('(hover: none)').matches;
    this.isTouchDevice = coarsePrimary && (!fineAny || hoverNone);

    this.bind(window, 'keydown', this.onKeyDown as EventListener);
    this.bind(window, 'keyup', this.onKeyUp as EventListener);
    this.bind(window, 'blur', this.onBlur as EventListener);
    this.bind(document, 'mousemove', this.onMouseMove as EventListener);
    this.bind(document, 'mousedown', this.onMouseDown as EventListener);
    this.bind(document, 'mouseup', this.onMouseUp as EventListener);
    this.bind(document, 'wheel', this.onWheel as EventListener, { passive: false });
    this.bind(document, 'pointerlockchange', this.handlePointerLockChange as EventListener);
    this.bind(canvas, 'contextmenu', ((event: Event) => event.preventDefault()) as EventListener);
    this.bind(canvas, 'pointerdown', this.onPointerDown as EventListener);
    this.bind(window, 'pointermove', this.onPointerMove as EventListener);
    this.bind(window, 'pointerup', this.onPointerUp as EventListener);
    this.bind(window, 'pointercancel', this.onPointerUp as EventListener);
    this.bind(canvas, 'touchstart', this.handleFirstGesture as EventListener, { passive: true });
    this.bind(canvas, 'mousedown', this.handleFirstGesture as EventListener);
  }

  private handleFirstGesture = (): void => {
    if (this.onFirstGesture) this.onFirstGesture();
  };

  private bind(target: EventTarget, type: string, listener: EventListener, options?: AddEventListenerOptions): void {
    target.addEventListener(type, listener, options);
    this.listeners.push([target, type, listener]);
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.code === 'Space' || event.code === 'Tab' || event.code === 'F1') event.preventDefault();
    if (!this.keys.has(event.code)) this.pressed.add(event.code);
    this.keys.add(event.code);
    if (event.code === 'Escape') this.pressed.add('Escape');
    if (event.code === 'Enter') this.pressed.add('Enter');
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseButtons.clear();
    this.pressed.clear();
    this.mousePressed.clear();
    this.mobile.moveX = 0;
    this.mobile.moveY = 0;
    this.mobile.fire = false;
    this.mobile.aim = false;
  };

  private onMouseMove = (event: MouseEvent): void => {
    if (!this.pointerLocked) return;
    this.mouseDeltaX += event.movementX;
    this.mouseDeltaY += event.movementY;
  };

  private onMouseDown = (event: MouseEvent): void => {
    if (!this.pointerLocked) return;
    if (!this.mouseButtons.has(event.button)) this.mousePressed.add(event.button);
    this.mouseButtons.add(event.button);
    if (this.onFirstGesture) this.onFirstGesture();
  };

  private onMouseUp = (event: MouseEvent): void => {
    this.mouseButtons.delete(event.button);
  };

  private onWheel = (event: WheelEvent): void => {
    if (!this.pointerLocked) return;
    event.preventDefault();
    this.wheelDelta += Math.sign(event.deltaY);
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
    if (!this.pointerLocked) {
      this.mouseButtons.clear();
      this.keys.clear();
    }
    this.onPointerLockChange?.(this.pointerLocked);
  };

  private onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === 'mouse') return;
    if (this.lookPointerId !== null) return;
    this.lookPointerId = event.pointerId;
    this.lastLookX = event.clientX;
    this.lastLookY = event.clientY;
    if (this.onFirstGesture) this.onFirstGesture();
  };

  private onPointerMove = (event: PointerEvent): void => {
    if (event.pointerId !== this.lookPointerId) return;
    this.mobile.lookX += event.clientX - this.lastLookX;
    this.mobile.lookY += event.clientY - this.lastLookY;
    this.lastLookX = event.clientX;
    this.lastLookY = event.clientY;
  };

  private onPointerUp = (event: PointerEvent): void => {
    if (event.pointerId === this.lookPointerId) this.lookPointerId = null;
  };

  requestPointerLock(): void {
    if (this.isTouchDevice) return;
    const element = this.canvas;
    if (document.pointerLockElement === element) return;
    const request = element.requestPointerLock as (() => Promise<void> | void) | undefined;
    try {
      const result = request?.call(element);
      if (result && typeof (result as Promise<void>).catch === 'function') {
        (result as Promise<void>).catch(() => {
          /* Pointer lock can be denied if the click was not trusted; the next click retries. */
        });
      }
    } catch {
      /* Older browsers throw when locking during a transition. */
    }
  }

  exitPointerLock(): void {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  isDown(code: string): boolean {
    return this.keys.has(code);
  }

  wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  isMouseDown(button: number): boolean {
    return this.mouseButtons.has(button) || (button === 0 && this.mobile.fire);
  }

  wasMousePressed(button: number): boolean {
    return this.mousePressed.has(button);
  }

  consumeWheel(): number {
    const value = this.wheelDelta;
    this.wheelDelta = 0;
    return value;
  }

  consumeLook(): { x: number; y: number } {
    const x = this.mouseDeltaX + this.mobile.lookX;
    const y = this.mouseDeltaY + this.mobile.lookY;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.mobile.lookX = 0;
    this.mobile.lookY = 0;
    return { x, y };
  }

  endFrame(): void {
    this.pressed.clear();
    this.mousePressed.clear();
  }

  /** Programmatically queue a key press (used by the mobile touch buttons). */
  simulatePress(code: string): void {
    this.pressed.add(code);
  }

  clearPressed(code: string): void {
    this.pressed.delete(code);
  }

  clearMouseButtons(): void {
    this.mouseButtons.clear();
  }

  setMobileButton(button: 'fire' | 'aim' | 'reload' | 'heal' | 'interact' | 'sprint' | 'crouch', value: boolean): void {
    this.mobile[button] = value;
    if (value && button === 'interact') this.pressed.add('KeyE');
    if (value && button === 'reload') this.pressed.add('KeyR');
    if (value && button === 'heal') this.pressed.add('KeyQ');
  }

  setMobileMove(x: number, y: number): void {
    this.mobile.moveX = x;
    this.mobile.moveY = y;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const [target, type, listener] of this.listeners) {
      target.removeEventListener(type, listener);
    }
    this.listeners.length = 0;
    this.keys.clear();
    this.mouseButtons.clear();
    this.pressed.clear();
    this.mousePressed.clear();
  }
}
