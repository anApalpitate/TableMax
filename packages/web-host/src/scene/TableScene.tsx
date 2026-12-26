import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { mountScene } from './runtime';
import { useScenePreference } from '../preferences/useScenePreference';

export interface TableSceneProps {
  game: string;
  pack: string;
  /** Only provide visible material, geometry and public piece locations. */
  describe: (root: HTMLElement, size: DOMRect) => object | null;
  compact?: boolean;
  still?: boolean;
  /** Sample animated HTML anchors only while their saved motion is active. */
  tracking?: (root: HTMLElement) => boolean;
  /** Subtrees that own local edits, such as a rack or a reorderable group. */
  watch?: string;
}

/** One bounded, detachable scene. HTML remains the input and accessibility
 * surface, including while WebGL starts, is interrupted, or isn't available. */
export function TableScene(props: TableSceneProps) {
  const [enabled] = useScenePreference();
  return enabled ? (
    <SceneSurface key={props.game + '|' + props.pack} {...props} />
  ) : null;
}

function SceneSurface({
  game,
  pack,
  describe,
  compact = false,
  still = false,
  tracking,
  watch,
}: TableSceneProps) {
  const holder = useRef<HTMLDivElement>(null);
  const update = useRef<() => void>(() => {});
  const props = useRef({ describe, compact, still, tracking });
  const [drawn, setDrawn] = useState<{
    pack: string;
    game: string;
    phase: 'ready' | 'fallback';
  }>();
  const phase =
    drawn?.pack === pack && drawn.game === game ? drawn.phase : 'pending';
  useLayoutEffect(() => {
    props.current = { describe, compact, still, tracking };
    update.current();
  });
  useEffect(() => {
    const node = holder.current;
    const root = node?.parentElement;
    if (!root || !node) return;
    const canvas = document.createElement('canvas');
    canvas.tabIndex = -1;
    canvas.style.cssText =
      'display:block;width:100%;height:100%;pointer-events:none;';
    node.append(canvas);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let disposed = false;
    let queued = 0;
    let previous = '';
    let visible = true;
    let send:
      ((payload: string, width?: number, height?: number) => void) | undefined;
    let stop: (() => void) | undefined;
    const fail = () => {
      if (disposed) return;
      send = undefined;
      setDrawn({ pack, game, phase: 'fallback' });
      canvas.remove();
    };
    function refresh() {
      if (!queued && !disposed) queued = requestAnimationFrame(draw);
    }
    function draw() {
      queued = 0;
      if (disposed || !node || !root) return;
      const rect = node.getBoundingClientRect();
      const options = props.current;
      const hidden =
        !visible ||
        document.hidden ||
        rect.width < 1 ||
        rect.height < 1 ||
        (window.parent !== window &&
          root.closest('[data-player-table]') !== null &&
          !document.documentElement.hasAttribute('data-horizontal-table')) ||
        document.documentElement.hasAttribute('data-table-obscured');
      if (hidden) {
        if (send && previous !== 'hidden') {
          send('{"hidden":true}');
          previous = 'hidden';
        }
        return;
      }
      const scale = Math.min(
        window.devicePixelRatio || 1,
        options.compact ? 1.25 : 1.75,
        (options.compact ? 1280 : 2880) / Math.max(rect.width, rect.height),
      );
      const width = Math.max(1, Math.round(rect.width * scale));
      const height = Math.max(1, Math.round(rect.height * scale));
      if (canvas.dataset.renderer !== 'worker') {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
      }
      if (!stop) {
        stop = mountScene(canvas, pack, game, {
          ready(write) {
            send = write;
            canvas.tabIndex = -1;
            refresh();
          },
          painted() {
            if (!disposed) setDrawn({ pack, game, phase: 'ready' });
          },
          failed: fail,
        });
      }
      if (!send) return;
      try {
        const scene = options.describe(root, rect);
        if (scene === null) return;
        const json = JSON.stringify({
          width: rect.width,
          height: rect.height,
          pixelWidth: width,
          pixelHeight: height,
          compact: options.compact,
          still: options.still || reduced.matches,
          scene,
        });
        if (json !== previous) {
          send(json, width, height);
          previous = json;
        }
        if (options.tracking?.(root)) refresh();
      } catch {
        stop();
        fail();
      }
    }
    const size = new ResizeObserver(refresh);
    size.observe(node);
    const guard = new MutationObserver(refresh);
    guard.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-table-obscured', 'data-horizontal-table'],
    });
    const changes =
      watch &&
      new MutationObserver((records) => {
        for (const entry of records) {
          if (node.contains(entry.target)) continue;
          if (entry.target instanceof Element && entry.target.closest(watch)) {
            refresh();
            return;
          }
          if (
            entry.type === 'childList' &&
            [...entry.addedNodes, ...entry.removedNodes].some(
              (child) =>
                child instanceof Element &&
                (child.matches(watch) || child.querySelector(watch)),
            )
          ) {
            refresh();
            return;
          }
        }
      });
    if (changes)
      changes.observe(root, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: [
          'class',
          'style',
          'aria-pressed',
          'data-selected',
          'data-fresh',
          'data-occupied',
          'data-face',
          'data-kind',
          'data-state',
        ],
      });
    const visibleArea = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      refresh();
    });
    visibleArea.observe(node);
    // Zoom, drag, focus and transitions can update anchors without a React commit.
    root.addEventListener('scroll', refresh, true);
    root.addEventListener('transitionend', refresh);
    root.addEventListener('animationend', refresh);
    window.addEventListener('resize', refresh);
    document.addEventListener('visibilitychange', refresh);
    reduced.addEventListener('change', refresh);
    update.current = refresh;
    refresh();
    return () => {
      disposed = true;
      cancelAnimationFrame(queued);
      size.disconnect();
      guard.disconnect();
      if (changes) changes.disconnect();
      visibleArea.disconnect();
      root.removeEventListener('scroll', refresh, true);
      root.removeEventListener('transitionend', refresh);
      root.removeEventListener('animationend', refresh);
      window.removeEventListener('resize', refresh);
      document.removeEventListener('visibilitychange', refresh);
      reduced.removeEventListener('change', refresh);
      update.current = () => {};
      send = undefined;
      stop?.();
      canvas.remove();
    };
  }, [pack, game, watch]);
  return (
    <div
      ref={holder}
      aria-hidden="true"
      inert
      data-table-scene={phase}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        visibility: phase === 'ready' ? 'visible' : 'hidden',
        overflow: 'hidden',
      }}
    />
  );
}
