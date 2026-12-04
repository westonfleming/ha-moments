import { LitElement, css, type PropertyValues } from "lit";

/**
 * Motion for every Moments card: cards ease in as a view opens, press in and spring back,
 * and ease between states. It all happens inside the cards; Home Assistant's own view
 * switching is left alone. Reduce Motion (iOS, macOS, Android, Windows) keeps fades and
 * colour changes but stops anything that moves.
 *
 * Off for every card: `moments-motion: off` in the theme. Off for one card: `motion: false`.
 */
export interface MotionConfig {
  /** false: no motion on this card. Default: on, unless the theme sets moments-motion: off. */
  motion?: boolean;
}

export const validateMotion = (card: string, c: MotionConfig) => {
  if (c.motion !== undefined && typeof c.motion !== "boolean") throw new Error(`${card}: motion must be true or false`);
};

const themeOff = (el: HTMLElement) => {
  try {
    return getComputedStyle(el).getPropertyValue("--moments-motion").trim().replace(/["']/g, "") === "off";
  } catch {
    return false;
  }
};

/** The device asks for less motion. */
export const reducedMotion = () => {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

/** Whether a card animates at all: its own motion option, else the theme. */
export const motionOn = (el: HTMLElement, c?: MotionConfig) => (c?.motion ?? !themeOff(el)) !== false;

/** Whether a card may move things: motion on and Reduce Motion off. */
export const canMove = (el: HTMLElement, c?: MotionConfig) => motionOn(el, c) && !reducedMotion();

const run = (el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
  if (typeof (el as HTMLElement).animate !== "function") return undefined;
  try {
    return (el as HTMLElement).animate(frames, opts);
  } catch {
    return undefined;
  }
};

/** A card easing in as its view opens: a fade, plus a short rise unless Reduce Motion is on. */
export const enter = (el: HTMLElement) =>
  run(
    el,
    reducedMotion() ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
    { duration: reducedMotion() ? 200 : 380, easing: "cubic-bezier(.2,.8,.3,1)" },
  );

/** Glow spreading from the touch point, for something being switched on. */
export const glowFrom = (card: HTMLElement, x: number, y: number) => {
  const r = card.getBoundingClientRect();
  const lx = x - r.left;
  const ly = y - r.top;
  const R = Math.hypot(Math.max(lx, r.width - lx), Math.max(ly, r.height - ly));
  const g = document.createElement("span");
  g.className = "moments-glow";
  card.append(g);
  const a = run(
    g,
    [
      { opacity: 1, clipPath: `circle(0px at ${lx}px ${ly}px)` },
      { opacity: 0.8, clipPath: `circle(${R * 0.7}px at ${lx}px ${ly}px)`, offset: 0.6 },
      { opacity: 0, clipPath: `circle(${R}px at ${lx}px ${ly}px)` },
    ],
    { duration: 650, easing: "ease-out" },
  );
  if (a) a.onfinish = () => g.remove();
  else g.remove();
};

/** A short swell before a card opens another view. Resolves when it's done (at once without motion). */
export const swell = (el: HTMLElement) =>
  new Promise<void>((done) => {
    const a = run(el, [{ transform: "scale(1)" }, { transform: "scale(1.035)", filter: "brightness(1.12)" }], {
      duration: 180,
      easing: "cubic-bezier(.3,1.4,.5,1)",
    });
    if (a) a.onfinish = () => done();
    else done();
  });

/** Pointer handlers that mark a pressed element, for the press-in and spring-back. */
export const press = (ev: PointerEvent) => {
  if (ev.button === 0) (ev.currentTarget as Element).classList.add("press");
};
export const release = (ev: Event) => (ev.currentTarget as Element).classList.remove("press");

/** Every Moments card: eases in as its view opens, unless motion is off. */
export class MomentsElement extends LitElement {
  protected firstUpdated(changed: PropertyValues) {
    super.firstUpdated(changed);
    if (motionOn(this, (this as unknown as { config?: MotionConfig }).config)) enter(this);
  }
}

/**
 * Shared motion styles. Put class "motion" on the card's ha-card (or another root) when
 * motion is on; "press" is added while it's held.
 */
export const motionStyles = css`
  .motion {
    --moments-spring: cubic-bezier(0.3, 1.6, 0.45, 1);
    transition:
      transform 0.5s var(--moments-spring),
      background-color 0.45s ease,
      border-color 0.45s ease,
      box-shadow 0.45s ease,
      color 0.45s ease;
  }
  .motion.press {
    transform: scale(0.965);
    transition-duration: 0.12s, 0.45s, 0.45s, 0.45s, 0.45s;
    transition-timing-function: ease-out, ease, ease, ease, ease;
  }
  .moments-glow {
    position: absolute;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    opacity: 0;
    background: color-mix(in srgb, var(--tint, var(--moments-on)) 40%, transparent);
  }
  @keyframes moments-breathe {
    0%,
    100% {
      box-shadow: 0 0 0 0 color-mix(in srgb, var(--tint, var(--moments-on)) 0%, transparent);
    }
    50% {
      box-shadow: 0 0 18px 1px color-mix(in srgb, var(--tint, var(--moments-on)) 45%, transparent);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .motion,
    .motion.press {
      transform: none;
    }
    .motion * {
      animation: none !important;
    }
  }
`;
