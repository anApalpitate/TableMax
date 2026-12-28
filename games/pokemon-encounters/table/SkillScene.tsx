import { useLayoutEffect, useRef } from 'react';
import type { Entry } from './field';
import type { Layout } from './layout';
import { entrance } from './receipt';
import { paintSkill } from './skill-paint';
import './skills.css';

// The scene receives no board faces, drafts, player IDs or private peek.
// The card and coin already on the table remain the focus of the effect.
export function SkillScene({
  entry,
  layout,
}: {
  entry: Entry;
  layout: Layout;
}) {
  const layer = useRef<HTMLDivElement>(null);
  const skill = entrance(entry);
  const category = entry.action?.cardCategory;
  const started = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    const holder = layer.current;
    if (!holder || !category || !skill || !layout.w || !layout.h) return;
    const node = document.createElement('canvas');
    node.className = 'pk-burst';
    node.dataset.effect = category;
    const ctx = node.getContext('2d');
    if (!ctx) return;
    started.current ??= performance.now();
    const at = started.current;
    if (performance.now() - at >= skill.duration) return;
    holder.append(node);
    const scale = Math.min(
      window.devicePixelRatio || 1,
      1.5,
      Math.sqrt(2000000 / (layout.w * layout.h)),
    );
    node.width = Math.round(layout.w * scale);
    node.height = Math.round(layout.h * scale);
    ctx.scale(scale, scale);
    let frame = 0;
    const release = () => {
      cancelAnimationFrame(frame);
      node.remove();
    };
    const paint = (now: number) => {
      const progress = Math.max(0, (now - at) / skill.duration);
      ctx.clearRect(0, 0, layout.w, layout.h);
      if (progress >= 1) {
        // The visual lifetime follows the last painted frame even when a
        // background tab or busy renderer delays the receipt timeout.
        release();
        return;
      }
      paintSkill(ctx, layout, skill.id, progress);
      frame = requestAnimationFrame(paint);
    };
    frame = requestAnimationFrame(paint);
    return release;
  }, [layout, skill, category]);
  return skill ? (
    <div
      ref={layer}
      className="pk-skill-layer"
      aria-hidden="true"
      data-effect={skill.id}
    />
  ) : null;
}
