import { GEM_PALETTES, GemColor, GemPalette } from './types';

type Point = [number, number];

function tracePoly(ctx: CanvasRenderingContext2D, pts: Point[]): void {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function regularPolygon(sides: number, radius: number, angleOffset: number, scaleX = 1, scaleY = 1): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < sides; i++) {
    const a = angleOffset + (i / sides) * Math.PI * 2;
    pts.push([Math.cos(a) * radius * scaleX, Math.sin(a) * radius * scaleY]);
  }
  return pts;
}

function scalePoly(pts: Point[], sx: number, sy = sx, dy = 0): Point[] {
  return pts.map(([x, y]) => [x * sx, y * sy + dy]);
}

function getGemOuterAndTable(color: GemColor, r: number): { outer: Point[]; table: Point[] } {
  switch (color) {
    case 0: {
      // Ruby — Princess Cushion Square (chamfered square)
      const o = r * 0.86;
      const ch = r * 0.18;
      const outer: Point[] = [
        [-o + ch, -o],
        [o - ch, -o],
        [o, -o + ch],
        [o, o - ch],
        [o - ch, o],
        [-o + ch, o],
        [-o, o - ch],
        [-o, -o + ch],
      ];
      const table = scalePoly(outer, 0.56, 0.56, -r * 0.03);
      return { outer, table };
    }
    case 1: {
      // Sapphire — Inverted Royal Teardrop / Shield Pear Cut
      const outer: Point[] = [
        [0, -r * 0.94],
        [r * 0.5, -r * 0.42],
        [r * 0.82, r * 0.14],
        [r * 0.64, r * 0.66],
        [r * 0.25, r * 0.92],
        [-r * 0.25, r * 0.92],
        [-r * 0.64, r * 0.66],
        [-r * 0.82, r * 0.14],
        [-r * 0.5, -r * 0.42],
      ];
      const table = scalePoly(outer, 0.54, 0.52, r * 0.04);
      return { outer, table };
    }
    case 2: {
      // Emerald — Classic Octagonal Step Cut (slightly tall rectangle chamfer)
      const w = r * 0.82;
      const h = r * 0.92;
      const c = r * 0.34;
      const outer: Point[] = [
        [-w + c, -h],
        [w - c, -h],
        [w, -h + c],
        [w, h - c],
        [w - c, h],
        [-w + c, h],
        [-w, h - c],
        [-w, -h + c],
      ];
      const table = scalePoly(outer, 0.56, 0.58, -r * 0.02);
      return { outer, table };
    }
    case 3: {
      // Topaz — Iconic Golden Rhombus / Marquise Diamond
      const outer: Point[] = [
        [0, -r * 0.96],
        [r * 0.52, -r * 0.44],
        [r * 0.94, 0],
        [r * 0.52, r * 0.44],
        [0, r * 0.96],
        [-r * 0.52, r * 0.44],
        [-r * 0.94, 0],
        [-r * 0.52, -r * 0.44],
      ];
      const table = scalePoly(outer, 0.52, 0.52, -r * 0.02);
      return { outer, table };
    }
    case 4: {
      // Amethyst — Royal Inverted Trillion Triangle Cut (beveled corners)
      const outer: Point[] = [
        [-r * 0.68, -r * 0.82],
        [0, -r * 0.89],
        [r * 0.68, -r * 0.82],
        [r * 0.92, -r * 0.48],
        [r * 0.54, r * 0.3],
        [r * 0.16, r * 0.9],
        [-r * 0.16, r * 0.9],
        [-r * 0.54, r * 0.3],
        [-r * 0.92, -r * 0.48],
      ];
      const table = scalePoly(outer, 0.52, 0.5, -r * 0.08);
      return { outer, table };
    }
    case 5: {
      // Diamond — 12-Facet Brilliant Round Cut
      const outer = regularPolygon(12, r * 0.91, -Math.PI / 2);
      const table = regularPolygon(12, r * 0.5, -Math.PI / 2 + Math.PI / 12);
      return { outer, table };
    }
    case 6:
    default: {
      // Citrine — Imperial Flat-Top Hexagon Cut
      const outer = regularPolygon(6, r * 0.94, -Math.PI / 6, 1.0, 0.96);
      const table = scalePoly(outer, 0.54, 0.54, -r * 0.02);
      return { outer, table };
    }
  }
}

/**
 * Directional facet shading helper simulating top-left lapidary key light (-0.65, -0.76)
 * plus a secondary warm bottom-right internal bounce reflection (refraction!).
 */
function shadeFacet(
  p1: Point,
  p2: Point,
  p3: Point,
  p4: Point,
  palette: GemPalette,
  isDiamond: boolean,
  index: number,
): string {
  const cx = (p1[0] + p2[0] + p3[0] + p4[0]) * 0.25;
  const cy = (p1[1] + p2[1] + p3[1] + p4[1]) * 0.25;
  const len = Math.hypot(cx, cy) || 1;
  const nx = cx / len;
  const ny = cy / len;

  // Key light from top-left
  const key = nx * -0.58 + ny * -0.81;
  // Internal total-reflection fire on opposite bottom-right bevel
  const fire = nx * 0.52 + ny * 0.85;

  if (isDiamond) {
    if (key > 0.65) return '#ffffff';
    if (key > 0.25) return index % 2 === 0 ? '#e3f1ff' : '#f4ebff';
    if (fire > 0.65) return index % 2 === 0 ? '#bae6fd' : '#fce7f3';
    if (key > -0.25) return '#9cb3cc';
    return '#4b5f79';
  }

  if (key > 0.68) return palette.highlight;
  if (key > 0.26) return palette.bright;
  if (fire > 0.68) return palette.bright;
  if (fire > 0.35) return palette.mid;
  if (key > -0.2) return palette.mid;
  if (key > -0.58) return palette.dark;
  return palette.deep;
}

function renderGemToCanvas(color: GemColor, pixelSize: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = pixelSize;
  canvas.height = pixelSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const palette = GEM_PALETTES[color];
  const half = pixelSize * 0.5;
  const r = pixelSize * 0.44;
  const isDiamond = color === 5;
  const { outer, table } = getGemOuterAndTable(color, r);

  ctx.save();
  ctx.translate(half, half);

  // 1. Soft dark contact drop shadow anchoring gem inside stone socket
  ctx.save();
  ctx.translate(0, r * 0.09);
  tracePoly(ctx, outer);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.filter = `blur(${Math.max(1, pixelSize * 0.025)}px)`;
  ctx.fill();
  ctx.restore();

  // 2. Base deep pavilion silhouette fill
  tracePoly(ctx, outer);
  const baseGrad = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.06, 0, 0, r * 1.05);
  baseGrad.addColorStop(0, palette.bright);
  baseGrad.addColorStop(0.55, palette.mid);
  baseGrad.addColorStop(1, palette.deep);
  ctx.fillStyle = baseGrad;
  ctx.fill();

  // 3. Crown bevel facets connecting outer girdle to inner table
  const n = outer.length;
  const midRing = outer.map((pt, i): Point => [
    pt[0] * 0.42 + table[i][0] * 0.58,
    pt[1] * 0.42 + table[i][1] * 0.58,
  ]);

  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    const o1 = outer[i];
    const o2 = outer[next];
    const m1 = midRing[i];
    const m2 = midRing[next];
    const t1 = table[i];
    const t2 = table[next];

    // Outer step bevel quad
    tracePoly(ctx, [o1, o2, m2, m1]);
    ctx.fillStyle = shadeFacet(o1, o2, m2, m1, palette, isDiamond, i);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = Math.max(0.75, pixelSize * 0.008);
    ctx.stroke();

    // Inner star/bezel split triangles for extra lapidary sparkle
    const starMid: Point = [(o1[0] + o2[0]) * 0.25 + (t1[0] + t2[0]) * 0.25, (o1[1] + o2[1]) * 0.25 + (t1[1] + t2[1]) * 0.25];
    tracePoly(ctx, [m1, m2, starMid]);
    ctx.fillStyle = shadeFacet(m1, m2, starMid, t1, palette, isDiamond, i + 1);
    ctx.globalAlpha = 0.72;
    ctx.fill();
    ctx.globalAlpha = 1;

    tracePoly(ctx, [m1, starMid, t1]);
    ctx.fillStyle = i % 2 === 0 ? palette.dark : palette.bright;
    ctx.globalAlpha = 0.34;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // 4. Emerald step-cut concentric inner step ring
  if (color === 2) {
    const stepRing = scalePoly(outer, 0.74, 0.75, -r * 0.01);
    tracePoly(ctx, stepRing);
    ctx.strokeStyle = 'rgba(212, 255, 239, 0.42)';
    ctx.lineWidth = Math.max(1, pixelSize * 0.014);
    ctx.stroke();
  }

  // 5. Internal pavilion star refraction behind the flat table
  tracePoly(ctx, table);
  ctx.save();
  ctx.clip();

  const tableGrad = ctx.createLinearGradient(-r * 0.45, -r * 0.55, r * 0.45, r * 0.58);
  tableGrad.addColorStop(0, palette.deep);
  tableGrad.addColorStop(0.28, palette.dark);
  tableGrad.addColorStop(0.68, palette.mid);
  tableGrad.addColorStop(1, palette.bright);
  ctx.fillStyle = tableGrad;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  // Internal triangular culet facets reflecting light from deep inside the gem
  const center: Point = [0, r * 0.04];
  for (let i = 0; i < n; i++) {
    const next = (i + 1) % n;
    tracePoly(ctx, [center, table[i], table[next]]);
    if (isDiamond) {
      ctx.fillStyle =
        i % 3 === 0
          ? 'rgba(255,255,255,0.68)'
          : i % 3 === 1
            ? 'rgba(186,230,253,0.45)'
            : 'rgba(100,116,139,0.28)';
    } else {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.2)';
    }
    ctx.fill();
  }

  // Radiant bottom-right inner fire caustic pool
  const fireGrad = ctx.createRadialGradient(r * 0.16, r * 0.24, r * 0.02, r * 0.14, r * 0.2, r * 0.52);
  fireGrad.addColorStop(0, palette.highlight);
  fireGrad.addColorStop(0.45, palette.spark);
  fireGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = isDiamond ? 0.65 : 0.48;
  ctx.fillStyle = fireGrad;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.globalAlpha = 1;

  // Glossy diagonal window reflection across the upper table facet
  ctx.beginPath();
  ctx.moveTo(-r * 0.7, -r * 0.15);
  ctx.lineTo(r * 0.18, -r * 0.75);
  ctx.lineTo(r * 0.52, -r * 0.42);
  ctx.lineTo(-r * 0.36, r * 0.18);
  ctx.closePath();
  const gloss = ctx.createLinearGradient(-r * 0.3, -r * 0.55, r * 0.15, r * 0.05);
  gloss.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  gloss.addColorStop(0.55, 'rgba(255, 255, 255, 0.2)');
  gloss.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = gloss;
  ctx.fill();

  ctx.restore();

  // 6. Crisp bright table rim highlight
  tracePoly(ctx, table);
  ctx.strokeStyle = isDiamond ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.62)';
  ctx.lineWidth = Math.max(1, pixelSize * 0.015);
  ctx.stroke();

  // 7. Outer dark lapidary girdle silhouette + delicate top rim sheen for maximum contrast
  tracePoly(ctx, outer);
  ctx.strokeStyle = 'rgba(5, 6, 11, 0.78)';
  ctx.lineWidth = Math.max(1.5, pixelSize * 0.022);
  ctx.stroke();

  // Upper-left crisp white pin-point star glint
  const glintX = table[0][0] * 0.62 - r * 0.08;
  const glintY = table[0][1] * 0.55 - r * 0.06;
  drawSparkleStar(ctx, glintX, glintY, r * 0.24, '#ffffff', 0.92);

  // Subtle inner secondary pin glint
  drawSparkleStar(ctx, r * 0.22, r * 0.25, r * 0.13, palette.highlight, 0.65);

  ctx.restore();
  return canvas;
}

export function drawSparkleStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  const inner = radius * 0.2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? radius : inner;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export class GemSpriteAtlas {
  private sprites: HTMLCanvasElement[] = [];
  private builtSize = 0;

  public ensureSize(cellPixelSize: number): void {
    // Render sprites at crisp 1.5x–2x resolution clamped nicely for performance
    const target = Math.max(64, Math.min(180, Math.round(cellPixelSize * 1.45)));
    if (this.sprites.length === GEM_PALETTES.length && Math.abs(target - this.builtSize) < 12) {
      return;
    }
    this.builtSize = target;
    this.sprites = GEM_PALETTES.map((p) => renderGemToCanvas(p.id, target));
  }

  public getSprite(color: GemColor): HTMLCanvasElement | undefined {
    return this.sprites[color];
  }
}

/**
 * Draws the animated cosmic Hypercube prism (Match-5 reward).
 */
export function drawHypercube(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  time: number,
): void {
  const r = size * 0.39;
  ctx.save();
  ctx.translate(cx, cy);

  // Ambient cosmic halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.32);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  halo.addColorStop(0.38, 'rgba(223, 184, 103, 0.55)');
  halo.addColorStop(0.7, 'rgba(99, 179, 255, 0.28)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
  ctx.fill();

  // Outer rotating dark obsidian-gold metallic gyro sphere facets
  ctx.save();
  ctx.rotate(time * 0.95);
  const outer = regularPolygon(8, r, 0);
  tracePoly(ctx, outer);
  const shellGrad = ctx.createLinearGradient(-r, -r, r, r);
  shellGrad.addColorStop(0, '#1e293b');
  shellGrad.addColorStop(0.5, '#090d16');
  shellGrad.addColorStop(1, '#312e81');
  ctx.fillStyle = shellGrad;
  ctx.fill();
  ctx.strokeStyle = '#f5df9f';
  ctx.lineWidth = Math.max(1.5, size * 0.032);
  ctx.stroke();

  // Crossed gold wireframe ribs
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(-Math.cos(a) * r, -Math.sin(a) * r);
    ctx.strokeStyle = 'rgba(245, 223, 159, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();

  // Counter-rotating inner prismatic square rings
  const ringColors = ['#fb7185', '#38bdf8', '#34d399', '#fbbf24'];
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.rotate(-time * (1.4 + k * 0.65) + k * (Math.PI / 4));
    const s = r * (0.72 - k * 0.14);
    ctx.strokeStyle = ringColors[(Math.floor(time * 3) + k) % ringColors.length];
    ctx.lineWidth = Math.max(1.4, size * 0.028);
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.restore();
  }

  // Orbiting chromatic energy beads
  for (let i = 0; i < 6; i++) {
    const a = time * 2.1 + (i * Math.PI * 2) / 6;
    const ox = Math.cos(a) * r * 0.64;
    const oy = Math.sin(a) * r * 0.64;
    const p = GEM_PALETTES[i];
    ctx.fillStyle = p.bright;
    ctx.beginPath();
    ctx.arc(ox, oy, Math.max(2, size * 0.042), 0, Math.PI * 2);
    ctx.fill();
  }

  // White-hot pulsing singularity core
  const pulse = 0.88 + Math.sin(time * 7.5) * 0.14;
  const core = ctx.createRadialGradient(0, 0, 1, 0, 0, r * 0.48 * pulse);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.55, '#fef3c7');
  core.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.5 * pulse, 0, Math.PI * 2);
  ctx.fill();

  drawSparkleStar(ctx, 0, 0, r * 0.42 * pulse, '#ffffff', 0.96);
  ctx.restore();
}

/**
 * Animated overlay for Flame, Star, and Supernova special gems.
 */
export function drawSpecialOverlay(
  ctx: CanvasRenderingContext2D,
  kind: 'flame' | 'star' | 'supernova',
  cx: number,
  cy: number,
  size: number,
  time: number,
): void {
  const r = size * 0.44;
  ctx.save();
  ctx.translate(cx, cy);

  if (kind === 'flame' || kind === 'supernova') {
    const pulse = 0.92 + Math.sin(time * 9 + cx * 0.05) * 0.12;
    const glow = ctx.createRadialGradient(0, 0, r * 0.12, 0, 0, r * 1.18 * pulse);
    glow.addColorStop(0, 'rgba(255, 250, 210, 0.72)');
    glow.addColorStop(0.45, 'rgba(251, 146, 60, 0.42)');
    glow.addColorStop(0.78, 'rgba(239, 68, 68, 0.22)');
    glow.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.18 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Flickering orbiting fire tongues
    for (let i = 0; i < 4; i++) {
      const a = time * 3.4 + (i * Math.PI) / 2;
      const fx = Math.cos(a) * r * 0.62;
      const fy = Math.sin(a) * r * 0.62 - Math.abs(Math.sin(time * 8 + i)) * r * 0.12;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.88)' : 'rgba(251, 146, 60, 0.8)';
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(2, size * 0.052), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (kind === 'star' || kind === 'supernova') {
    const pulse = 0.9 + Math.sin(time * 11 + cy * 0.04) * 0.14;
    ctx.globalCompositeOperation = 'lighter';

    // Crisp horizontal & vertical electric light flares
    const armLen = r * (kind === 'supernova' ? 1.24 : 1.06) * pulse;
    const armWidth = Math.max(2.2, size * (kind === 'supernova' ? 0.075 : 0.055));

    const drawArm = (angle: number, color: string) => {
      ctx.save();
      ctx.rotate(angle);
      const g = ctx.createLinearGradient(-armLen, 0, armLen, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, color);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-armLen, 0);
      ctx.lineTo(0, -armWidth);
      ctx.lineTo(armLen, 0);
      ctx.lineTo(0, armWidth);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    drawArm(0, 'rgba(255, 252, 232, 0.92)');
    drawArm(Math.PI / 2, 'rgba(255, 252, 232, 0.92)');

    if (kind === 'supernova') {
      drawArm(Math.PI / 4, 'rgba(253, 224, 71, 0.72)');
      drawArm(-Math.PI / 4, 'rgba(253, 224, 71, 0.72)');
    }

    // Orbiting bright spark ring
    ctx.strokeStyle = 'rgba(255, 250, 220, 0.58)';
    ctx.lineWidth = Math.max(1.2, size * 0.025);
    ctx.setLineDash([size * 0.09, size * 0.09]);
    ctx.save();
    ctx.rotate(time * 2.6);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);

    drawSparkleStar(ctx, 0, 0, r * 0.34 * pulse, '#ffffff', 0.95);
  }

  ctx.restore();
}
