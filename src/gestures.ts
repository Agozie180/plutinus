type Point = { x: number; y: number };
type Gesture =
  | { kind: 'scrub'; pointer: number; last: Point }
  | { kind: 'place'; pointer: number; origin: Point; item: string; sprite?: HTMLImageElement; ghost?: HTMLElement };

const point = (event: PointerEvent): Point => ({ x: event.clientX, y: event.clientY });

export function installGestures(
  stage: HTMLElement,
  onPlace: (item: string, target: string) => void,
  onScrub: (item: string, spot: string) => void,
) {
  let gesture: Gesture | undefined;
  let highlight: HTMLElement | undefined;
  let suppressedAt: Point | undefined;
  let clickTimer = 0;

  function targetAt(position: Point, selector: string) {
    const matched = document.elementFromPoint(position.x, position.y)?.closest<HTMLElement>(selector);
    return matched && stage.contains(matched) ? matched : undefined;
  }

  function scrub(position: Point) {
    const target = targetAt(position, '[data-verb="scrub"]');
    if (target?.dataset.item && target.dataset.target !== undefined) onScrub(target.dataset.item, target.dataset.target);
  }

  function capture(event: PointerEvent) {
    if (!stage.hasPointerCapture(event.pointerId)) stage.setPointerCapture(event.pointerId);
  }

  function hoverDrop(position: Point) {
    const target = targetAt(position, '[data-drop]:not(:disabled)');
    if (target !== highlight) {
      highlight?.classList.remove('drop-hover');
      target?.classList.add('drop-hover');
      highlight = target;
    }
    return target;
  }

  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !event.isPrimary || gesture) return;
    const start = point(event);
    const element = event.target as Element;
    if (element.closest('.work-plate.stage-scrub')) {
      gesture = { kind: 'scrub', pointer: event.pointerId, last: start };
      capture(event);
      event.preventDefault();
      scrub(start);
      return;
    }
    // Desktop browsers already provide native drag events. Touch and pen use a movable sprite.
    if (event.pointerType === 'mouse') return;
    const piece = element.closest<HTMLElement>('[data-piece][draggable="true"]');
    if (!piece?.dataset.piece) return;
    const sprite = piece.querySelector('img')?.cloneNode() as HTMLImageElement | undefined;
    gesture = { kind: 'place', pointer: event.pointerId, item: piece.dataset.piece, origin: start, sprite };
  });

  stage.addEventListener('pointermove', (event) => {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const current = point(event);
    if (gesture.kind === 'scrub') {
      const { last } = gesture;
      gesture.last = current;
      // Sample between pointer events so a fast stroke still crosses the spots it touches.
      const steps = Math.min(80, Math.ceil(Math.hypot(current.x - last.x, current.y - last.y) / 10));
      for (let i = 1; i <= steps; i++) scrub({ x: last.x + (current.x - last.x) * i / steps, y: last.y + (current.y - last.y) * i / steps });
      return;
    }
    if (!gesture.ghost) {
      if (Math.hypot(current.x - gesture.origin.x, current.y - gesture.origin.y) < 10) return;
      capture(event);
      const ghost = document.createElement('span');
      ghost.className = 'drag-ghost';
      ghost.setAttribute('aria-hidden', 'true');
      if (gesture.sprite) ghost.append(gesture.sprite);
      document.body.append(ghost);
      gesture.ghost = ghost;
    }
    gesture.ghost.style.transform = 'translate(' + current.x + 'px,' + current.y + 'px) translate(-50%,-50%)';
    hoverDrop(current);
  });

  function release(event: PointerEvent, cancelled = false) {
    if (!gesture || gesture.pointer !== event.pointerId) return;
    const ended = gesture;
    gesture = undefined;
    if (ended.kind === 'place') {
      if (!ended.ghost) return;
      const target = !cancelled && hoverDrop(point(event))?.dataset.drop;
      ended.ghost.remove();
      if (target) onPlace(ended.item, target);
    }
    highlight?.classList.remove('drop-hover');
    highlight = undefined;
    // A gesture can generate a compatibility click after pointerup. Keyboard clicks remain usable.
    suppressedAt = point(event);
    clearTimeout(clickTimer);
    clickTimer = window.setTimeout(() => { suppressedAt = undefined; }, 320);
  }

  stage.addEventListener('pointerup', (event) => release(event));
  stage.addEventListener('pointercancel', (event) => release(event, true));
  stage.addEventListener('lostpointercapture', (event) => {
    if (event.target === stage) release(event, true);
  });
  stage.addEventListener('click', (event) => {
    if (!suppressedAt || event.detail === 0 || Math.hypot(suppressedAt.x - event.clientX, suppressedAt.y - event.clientY) > 8) return;
    suppressedAt = undefined;
    event.preventDefault();
    event.stopPropagation();
  }, { capture: true });
}
