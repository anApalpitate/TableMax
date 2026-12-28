import { rocketPose, type Layout } from './layout';
import type { abilityEntrances } from '../variants/original-presentation';

type Brush = CanvasRenderingContext2D;
type Skill = keyof typeof abilityEntrances;
const tau = 2 * Math.PI;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (x: number) => 1 - (1 - clamp(x)) ** 3;
const fraction = (x: number) => x - Math.floor(x);
const seed = (i: number) => fraction(Math.sin(i * 12.903 + 7.81) * 4734.91);
function gleam(c: Brush, x: number, y: number, r: number, tint: string) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8;
    const d = r * (i % 2 ? 0.22 : 1);
    c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 1.36);
  }
  c.fillStyle = tint;
  c.fill();
}
function stroke(c: Brush, width: number, color: string) {
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
function wave(c: Brush, r: number, p: number, color: string) {
  if (p <= 0 || p >= 1) return;
  c.save();
  c.globalAlpha *= 1 - p;
  c.beginPath();
  c.arc(0, 0, r * (0.45 + ease(p) * 1.65), 0, tau);
  stroke(c, r * (1 - p) * 0.095, color);
  c.restore();
}

// Each branch grows out from the focus with its own travel time. The
// secondary discharge follows a different path, never a full-screen flash.
function lightning(c: Brush, r: number, t: number, span: number) {
  for (let i = 0; i < 10; i++) {
    const a = (tau * (i + seed(i) * 0.52)) / 10;
    const p = clamp((t - ((0.035 * i) % 0.13)) * 2.4);
    const reach = (span * 0.65 + r) * ease(p);
    c.save();
    c.rotate(a);
    const bend = seed(i + 41) > 0.5 ? 1 : -1;
    c.beginPath();
    c.moveTo(r * 0.17, 0);
    for (let k = 1; k <= 13; k++) {
      const x = (k * reach) / 13;
      const y =
        r *
        bend *
        ((seed(i * 17 + k) - 0.5) * 0.42 + Math.sin(t * 12 + k) * 0.055);
      c.lineTo(x, y);
      if (k === 4 || k === 8) {
        c.lineTo(x + r * 0.11, y + r * 0.15 * bend);
        c.lineTo(x + r * 0.16, y + r * 0.125 * bend);
        c.lineTo(x + r * 0.29, y + r * 0.35 * bend);
        c.moveTo(x, y);
      }
    }
    c.globalAlpha *= 0.67 + 0.3 * Math.sin(t * 17 + i);
    stroke(c, r * 0.071, '#ff9b1180');
    stroke(c, r * 0.032, '#ffe345');
    stroke(c, r * 0.012, '#fffde1');
    c.restore();
  }
  wave(c, r, t * 1.65 - 0.15, '#fff38f');
  wave(c, r, t * 1.65 - 0.46, '#8fffff');
  for (let i = 0; i < 46; i++) {
    const a = i * 2.4,
      d = r * (0.43 + fraction(t * 1.75 + seed(i)) * 2.2);
    c.save();
    c.rotate(a);
    c.fillStyle = i % 2 ? '#fffad0' : '#ffd321';
    c.fillRect(d, 0, r * (0.08 + seed(i) * 0.32), r * 0.018);
    c.restore();
  }
}

// Tilted orbital paths exchange two anonymous card backs. No board data.
function psychic(c: Brush, r: number, t: number) {
  c.save();
  c.rotate(-0.3 + t * 0.78);
  for (let i = 0; i < 3; i++) {
    const a = (i === 1 ? -1 : 1) * t * tau * 1.22 + i * 2.1;
    const w = r * (1.45 + i * 0.28) * (0.52 + 0.48 * ease(t * 3.7)),
      h = w * (0.37 + i * 0.1);
    c.save();
    c.rotate(i * 1.05);
    c.beginPath();
    c.ellipse(0, 0, w, h, 0, a - 4.8, a);
    stroke(c, r * 0.062, '#e892ff55');
    stroke(c, r * 0.013, i === 1 ? '#a2ffff' : '#fff4fa');
    for (let j = 0; j < 12; j++) {
      const angle = a - j * 0.17;
      gleam(
        c,
        Math.cos(angle) * w,
        Math.sin(angle) * h,
        r * (0.093 - j * 0.007),
        j % 2 ? '#ffdfed' : '#fff',
      );
    }
    c.restore();
  }
  for (const side of [-1, 1]) {
    const a = t * Math.PI * 1.42 + 0.1;
    const x = side * Math.cos(a) * r * 1.09,
      y = side * Math.sin(a) * r * 0.83;
    c.save();
    c.translate(x, y);
    c.rotate(0.5 * side - t * 2);
    c.beginPath();
    c.roundRect(-r * 0.123, -r * 0.17, r * 0.246, r * 0.34, r * 0.035);
    c.fillStyle = '#803ab6';
    c.fill();
    stroke(c, r * 0.022, '#fff2fe');
    gleam(c, 0, 0, r * 0.082, '#ffd0f7');
    c.restore();
  }
  c.restore();
  for (let i = 0; i < 40; i++) {
    const a = i * 2.4 + t,
      d = r * (0.65 + seed(i) * 2.1);
    gleam(
      c,
      d * Math.cos(a),
      d * Math.sin(a),
      r * 0.07 * (0.57 + 0.43 * Math.sin(i + t * 14)),
      '#fff8ee',
    );
  }
}

// Inked impact rosette, half-tone printing and diagonal speed lines.
function raid(c: Brush, r: number, t: number, span: number) {
  c.save();
  c.rotate(-0.29);
  for (let i = 0; i < 54; i++) {
    const y = (seed(i) - 0.5) * span * 1.5;
    const x = span * (1 - 2.2 * fraction(t * 1.14 + seed(i + 17)));
    const w = span * (0.085 + seed(i + 32) * 0.48);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + w, y - r * 0.027);
    c.lineTo(x + w * 0.25, y + r * 0.037);
    c.closePath();
    c.fillStyle = ['#ff524f', '#ffc651', '#fff0d8', '#571333'][i % 4]!;
    c.fill();
  }
  c.restore();
  c.save();
  c.rotate(0.13 * t);
  c.beginPath();
  for (let i = 0; i < 36; i++) {
    const a = (i * tau) / 36;
    const d =
      r *
      (i % 2 ? 0.92 : 1.12 + seed(i) * 0.3) *
      (0.5 + ease(t * 4) * 0.5 + 0.065 * Math.sin(t * 19));
    c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
  }
  c.closePath();
  stroke(c, r * 0.102, '#480e32');
  stroke(c, r * 0.053, '#fff4c7');
  c.fillStyle = '#db2547';
  c.fill();
  c.clip();
  c.fillStyle = '#73143b88';
  c.beginPath();
  for (let j = -11; j <= 11; j++)
    for (let i = -17; i <= 17; i++) {
      const x = r * (i * 0.085 + (j % 2) * 0.042),
        y = j * r * 0.085,
        radius = r * (0.012 + Math.abs(j) * 0.002);
      c.moveTo(x + radius, y);
      c.arc(x, y, radius, 0, tau);
    }
  c.fill();
  c.restore();
}

const colors = {
  zapdos: ['#072856', '#10849b', '#fff58c'],
  rocket: ['#341137', '#a21746', '#ffbd51'],
  mew: ['#43236e', '#a75cda', '#ffd3fc'],
} as const;
export function paintSkill(c: Brush, l: Layout, kind: Skill, t: number) {
  const { w, h, stage } = l;
  const pose = kind === 'rocket' ? rocketPose(l) : null;
  const x = stage.x + (pose ? pose.group.x + pose.group.w / 2 : stage.w * 0.5);
  const y = stage.y + (pose ? pose.coin.y + pose.coin.h / 2 : stage.h * 0.415);
  const r = pose ? pose.group.h * 0.5 : Math.min(stage.w, stage.h) * 0.48;
  const span = Math.hypot(w, h);
  const [dark, mid, shine] = colors[kind];
  c.save();
  c.beginPath();
  c.rect(0, 0, w, h);
  c.clip();
  const intensity = ease(t * 6) * (1 - ease((t - 0.76) / 0.24));
  c.globalAlpha = intensity;
  const g = c.createRadialGradient(x, y, 0, x, y, r * 2.3);
  g.addColorStop(0, shine);
  g.addColorStop(0.24, mid);
  g.addColorStop(0.67, dark + 'da');
  g.addColorStop(1, dark + '96');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.translate(x, y);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (kind === 'mew') psychic(c, r, t);
  else if (kind === 'zapdos') lightning(c, r, t, span);
  else if (pose) {
    raid(c, r, t, span);
    // The last pulse comes from the face-up coin, not the group portrait.
    c.save();
    c.translate(stage.x + pose.coin.x + pose.coin.w / 2 - x, 0);
    wave(c, pose.coin.w * 0.52, (t - 2 / 3) * 3, '#ffe89c');
    c.restore();
  }
  c.translate(-x, -y);
  // Soften the foreground over playable surfaces without dimming the HUD.
  c.globalCompositeOperation = 'destination-out';
  c.globalAlpha = 0.72;
  c.fillStyle = 'black';
  for (const { frame: f } of l.boards) {
    c.beginPath();
    c.roundRect(f.x, f.y, f.w, f.h, Math.min(f.w, f.h) * 0.08);
    c.fill();
  }
  if (l.publicTable)
    for (const f of l.sources) {
      c.beginPath();
      c.roundRect(f.x, f.y, f.w, f.h, f.w * 0.13);
      c.fill();
    }
  const feather = c.createLinearGradient(0, 0, 0, h);
  feather.addColorStop(0, '#000');
  feather.addColorStop((l.top + l.playable * 0.09) / h, '#0000');
  feather.addColorStop((h - l.foot - l.playable * 0.1) / h, '#0000');
  feather.addColorStop(1, '#000');
  c.globalAlpha = 1;
  c.fillStyle = feather;
  c.fillRect(0, 0, w, h);
  c.restore();
}
