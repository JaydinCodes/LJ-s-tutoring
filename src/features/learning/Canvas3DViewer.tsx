import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';

export type Vec3 = readonly [number, number, number];

export type MeshFace = {
  indices: readonly number[];
  tint?: 'primary' | 'secondary' | 'accent';
};

export type SolidMesh = {
  vertices: readonly Vec3[];
  faces: readonly MeshFace[];
  /** Optional explicit wire segments drawn on top (e.g., radius / height callouts or sphere meridians). */
  guides?: ReadonlyArray<{ from: Vec3; to: Vec3; style: 'accent' | 'muted' | 'dashed' }>;
  /** Optional smooth circles / meridians for curved solids. */
  curves?: ReadonlyArray<{ points: readonly Vec3[]; style: 'primary' | 'muted' | 'accent' }>;
  /** Show crisp vertex dots on polyhedra. */
  showVertices?: boolean;
};

export type PlatonicKind = 'tetrahedron' | 'cube' | 'octahedron' | 'dodecahedron' | 'icosahedron';
export type HingedNetKind = 'cube' | 'rectPrism' | 'squarePyramid' | 'triPrism' | 'cylinder';

function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function len(v: Vec3): number {
  return Math.hypot(v[0], v[1], v[2]) || 1;
}

function norm(v: Vec3): Vec3 {
  const l = len(v);
  return [v[0] / l, v[1] / l, v[2] / l];
}

function orientOutward(vertices: readonly Vec3[], rawFaces: readonly (readonly number[])[]): MeshFace[] {
  return rawFaces.map((face) => {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (const idx of face) {
      cx += vertices[idx][0];
      cy += vertices[idx][1];
      cz += vertices[idx][2];
    }
    const centroid: Vec3 = [cx / face.length, cy / face.length, cz / face.length];
    const normal = cross(sub(vertices[face[1]], vertices[face[0]]), sub(vertices[face[2]], vertices[face[0]]));
    const oriented = dot(normal, centroid) < 0 ? [...face].reverse() : [...face];
    return { indices: oriented, tint: 'primary' };
  });
}

function buildIcosahedronData(): { vertices: Vec3[]; rawFaces: number[][] } {
  const phi = (1 + Math.sqrt(5)) / 2;
  const raw: Vec3[] = [
    [0, 1, phi], [0, -1, phi], [0, 1, -phi], [0, -1, -phi],
    [1, phi, 0], [-1, phi, 0], [1, -phi, 0], [-1, -phi, 0],
    [phi, 0, 1], [-phi, 0, 1], [phi, 0, -1], [-phi, 0, -1],
  ];
  const vertices = raw.map(norm);
  const edgeLen = len(sub(vertices[0], vertices[1]));
  const tol = 0.08;
  const rawFaces: number[][] = [];
  for (let i = 0; i < vertices.length; i++) {
    for (let j = i + 1; j < vertices.length; j++) {
      if (Math.abs(len(sub(vertices[i], vertices[j])) - edgeLen) > tol) continue;
      for (let k = j + 1; k < vertices.length; k++) {
        if (
          Math.abs(len(sub(vertices[i], vertices[k])) - edgeLen) <= tol &&
          Math.abs(len(sub(vertices[j], vertices[k])) - edgeLen) <= tol
        ) {
          rawFaces.push([i, j, k]);
        }
      }
    }
  }
  return { vertices, rawFaces };
}

function buildDodecahedronMesh(): SolidMesh {
  const ico = buildIcosahedronData();
  const vertices: Vec3[] = ico.rawFaces.map((f) => {
    const cx = (ico.vertices[f[0]][0] + ico.vertices[f[1]][0] + ico.vertices[f[2]][0]) / 3;
    const cy = (ico.vertices[f[0]][1] + ico.vertices[f[1]][1] + ico.vertices[f[2]][1]) / 3;
    const cz = (ico.vertices[f[0]][2] + ico.vertices[f[1]][2] + ico.vertices[f[2]][2]) / 3;
    return norm([cx, cy, cz]);
  });
  const rawFaces: number[][] = ico.vertices.map((axis, vIdx) => {
    const incident: number[] = [];
    ico.rawFaces.forEach((f, fIdx) => {
      if (f.includes(vIdx)) incident.push(fIdx);
    });
    const ref: Vec3 = Math.abs(axis[0]) < 0.8 ? [1, 0, 0] : [0, 1, 0];
    const u = norm(cross(axis, ref));
    const v = cross(axis, u);
    incident.sort((a, b) => {
      const angA = Math.atan2(dot(vertices[a], v), dot(vertices[a], u));
      const angB = Math.atan2(dot(vertices[b], v), dot(vertices[b], u));
      return angA - angB;
    });
    return incident;
  });
  return { vertices, faces: orientOutward(vertices, rawFaces), showVertices: true };
}

const PLATONIC_CACHE: Record<PlatonicKind, SolidMesh> = (() => {
  const tetraRaw: Vec3[] = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]];
  const tetraV: Vec3[] = tetraRaw.map(norm);
  const cubeV: Vec3[] = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ].map((p) => [p[0] * 0.72, p[1] * 0.72, p[2] * 0.72]);
  const octaV: Vec3[] = [
    [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1],
  ];
  const ico = buildIcosahedronData();
  return {
    tetrahedron: {
      vertices: tetraV,
      faces: orientOutward(tetraV, [[0, 1, 2], [0, 3, 1], [0, 2, 3], [1, 3, 2]]),
      showVertices: true,
    },
    cube: {
      vertices: cubeV,
      faces: orientOutward(cubeV, [
        [0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4],
        [2, 3, 7, 6], [0, 3, 7, 4], [1, 2, 6, 5],
      ]),
      showVertices: true,
    },
    octahedron: {
      vertices: octaV,
      faces: orientOutward(octaV, [
        [2, 0, 4], [2, 4, 1], [2, 1, 5], [2, 5, 0],
        [3, 4, 0], [3, 1, 4], [3, 5, 1], [3, 0, 5],
      ]),
      showVertices: true,
    },
    dodecahedron: buildDodecahedronMesh(),
    icosahedron: {
      vertices: ico.vertices,
      faces: orientOutward(ico.vertices, ico.rawFaces),
      showVertices: true,
    },
  };
})();

export function getPlatonicMesh(kind: PlatonicKind): SolidMesh {
  return PLATONIC_CACHE[kind];
}

export function buildSphereMesh(radiusScale = 1): SolidMesh {
  const r = Math.max(0.45, Math.min(1.05, radiusScale));
  const curves: Array<{ points: Vec3[]; style: 'primary' | 'muted' | 'accent' }> = [];
  const segs = 40;
  for (const latDeg of [-55, -25, 0, 25, 55]) {
    const phi = (latDeg * Math.PI) / 180;
    const rr = r * Math.cos(phi);
    const y = r * Math.sin(phi);
    const pts: Vec3[] = [];
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      pts.push([rr * Math.cos(th), y, rr * Math.sin(th)]);
    }
    curves.push({ points: pts, style: latDeg === 0 ? 'accent' : 'muted' });
  }
  for (const lonDeg of [0, 45, 90, 135]) {
    const lam = (lonDeg * Math.PI) / 180;
    const pts: Vec3[] = [];
    for (let i = 0; i <= segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      pts.push([r * Math.cos(th) * Math.cos(lam), r * Math.sin(th), r * Math.cos(th) * Math.sin(lam)]);
    }
    curves.push({ points: pts, style: lonDeg === 0 ? 'primary' : 'muted' });
  }
  return {
    vertices: [[0, 0, 0], [r, 0, 0]],
    faces: [],
    curves,
    guides: [{ from: [0, 0, 0], to: [r, 0, 0], style: 'accent' }],
    showVertices: true,
  };
}

export function buildCylinderMesh(rNorm = 0.65, hNorm = 1.3): SolidMesh {
  const segs = 28;
  const halfH = hNorm / 2;
  const vertices: Vec3[] = [];
  const topRing: number[] = [];
  const botRing: number[] = [];
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = rNorm * Math.cos(a);
    const z = rNorm * Math.sin(a);
    topRing.push(vertices.length);
    vertices.push([x, halfH, z]);
    botRing.push(vertices.length);
    vertices.push([x, -halfH, z]);
  }
  const faces: MeshFace[] = [
    { indices: topRing, tint: 'accent' },
    { indices: [...botRing].reverse(), tint: 'accent' },
  ];
  for (let i = 0; i < segs; i++) {
    const n = (i + 1) % segs;
    faces.push({ indices: [topRing[i], botRing[i], botRing[n], topRing[n]], tint: 'primary' });
  }
  return {
    vertices,
    faces,
    guides: [
      { from: [0, -halfH, 0], to: [0, halfH, 0], style: 'dashed' },
      { from: [0, halfH, 0], to: [rNorm, halfH, 0], style: 'accent' },
    ],
    showVertices: false,
  };
}

function rotatePointAroundAxis(p: Vec3, origin: Vec3, axis: Vec3, angle: number): Vec3 {
  const u = norm(axis);
  const rel = sub(p, origin);
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const uxRel = cross(u, rel);
  const uDotRel = dot(u, rel);
  return [
    origin[0] + rel[0] * cosA + uxRel[0] * sinA + u[0] * uDotRel * (1 - cosA),
    origin[1] + rel[1] * cosA + uxRel[1] * sinA + u[1] * uDotRel * (1 - cosA),
    origin[2] + rel[2] * cosA + uxRel[2] * sinA + u[2] * uDotRel * (1 - cosA),
  ];
}

/**
 * Builds an animated 3D hinged net where fold ∈ [0, 1] smoothly folds
 * a flat 2D net (fold = 0) into the exact closed 3D solid (fold = 1).
 */
export function buildHingedNetMesh(
  kind: HingedNetKind,
  fold: number,
  dims: { l?: number; b?: number; h?: number; r?: number } = {},
): SolidMesh {
  const f = Math.max(0, Math.min(1, fold));

  if (kind === 'cube' || kind === 'rectPrism') {
    const rawL = kind === 'cube' ? 1 : (dims.l ?? 1.4);
    const rawB = kind === 'cube' ? 1 : (dims.b ?? 0.9);
    const rawH = kind === 'cube' ? 1 : (dims.h ?? 0.75);
    const maxFlat = Math.max(rawL + 2 * rawH, 2 * rawB + 2 * rawH);
    const scale = (1.95 - 0.35 * f) / maxFlat;
    const hl = (rawL * scale) / 2;
    const hb = (rawB * scale) / 2;
    const hh = rawH * scale;
    const yOff = -hh * 0.45 * f;
    const ang = (f * Math.PI) / 2;

    const verts: Vec3[] = [];
    const faces: MeshFace[] = [];
    const addQuad = (pts: Vec3[], tint: MeshFace['tint']) => {
      const start = verts.length;
      for (const pt of pts) verts.push([pt[0], pt[1] + yOff, pt[2]]);
      faces.push({ indices: [start, start + 1, start + 2, start + 3], tint });
    };

    // Base face on y = 0
    addQuad([[-hl, 0, -hb], [hl, 0, -hb], [hl, 0, hb], [-hl, 0, hb]], 'accent');

    // North flap (-z) hinges on z = -hb, axis (-1, 0, 0) folds +y
    const rotN = (p: Vec3) => rotatePointAroundAxis(p, [0, 0, -hb], [-1, 0, 0], ang);
    addQuad([
      [-hl, 0, -hb], [hl, 0, -hb],
      rotN([hl, 0, -hb - hh]), rotN([-hl, 0, -hb - hh]),
    ], 'primary');

    // South flap (+z) hinges on z = +hb, axis (1, 0, 0) folds +y
    const rotS = (p: Vec3) => rotatePointAroundAxis(p, [0, 0, hb], [1, 0, 0], ang);
    const sOutL = rotS([-hl, 0, hb + hh]);
    const sOutR = rotS([hl, 0, hb + hh]);
    addQuad([[-hl, 0, hb], [hl, 0, hb], sOutR, sOutL], 'primary');

    // Top lid hinges on outer edge of South flap
    const rotTop = (p: Vec3) => rotatePointAroundAxis(rotS(p), sOutL, [1, 0, 0], ang);
    addQuad([sOutL, sOutR, rotTop([hl, 0, hb + hh + 2 * hb]), rotTop([-hl, 0, hb + hh + 2 * hb])], 'accent');

    // West flap (-x) hinges on x = -hl, axis (0, 0, 1) folds +y
    const rotW = (p: Vec3) => rotatePointAroundAxis(p, [-hl, 0, 0], [0, 0, 1], ang);
    addQuad([
      [-hl, 0, -hb], [-hl, 0, hb],
      rotW([-hl - hh, 0, hb]), rotW([-hl - hh, 0, -hb]),
    ], 'secondary');

    // East flap (+x) hinges on x = +hl, axis (0, 0, -1) folds +y
    const rotE = (p: Vec3) => rotatePointAroundAxis(p, [hl, 0, 0], [0, 0, -1], ang);
    addQuad([
      [hl, 0, -hb], [hl, 0, hb],
      rotE([hl + hh, 0, hb]), rotE([hl + hh, 0, -hb]),
    ], 'secondary');

    return { vertices: verts, faces, showVertices: f > 0.92 };
  }

  if (kind === 'squarePyramid') {
    const s = 0.44;
    const h = 0.85;
    const slant = Math.hypot(h, s);
    const targetFold = Math.PI - Math.acos(s / slant);
    const ang = f * targetFold;
    const yOff = -h * 0.35 * f;
    const verts: Vec3[] = [];
    const faces: MeshFace[] = [];
    const addPoly = (pts: Vec3[], tint: MeshFace['tint']) => {
      const start = verts.length;
      for (const pt of pts) verts.push([pt[0], pt[1] + yOff, pt[2]]);
      faces.push({ indices: pts.map((_, i) => start + i), tint });
    };
    addPoly([[-s, 0, -s], [s, 0, -s], [s, 0, s], [-s, 0, s]], 'accent');
    addPoly([
      [-s, 0, -s], [s, 0, -s],
      rotatePointAroundAxis([0, 0, -s - slant], [0, 0, -s], [-1, 0, 0], ang),
    ], 'primary');
    addPoly([
      [s, 0, s], [-s, 0, s],
      rotatePointAroundAxis([0, 0, s + slant], [0, 0, s], [1, 0, 0], ang),
    ], 'primary');
    addPoly([
      [-s, 0, s], [-s, 0, -s],
      rotatePointAroundAxis([-s - slant, 0, 0], [-s, 0, 0], [0, 0, 1], ang),
    ], 'secondary');
    addPoly([
      [s, 0, -s], [s, 0, s],
      rotatePointAroundAxis([s + slant, 0, 0], [s, 0, 0], [0, 0, -1], ang),
    ], 'secondary');
    return { vertices: verts, faces, showVertices: true };
  }

  if (kind === 'triPrism') {
    const rawBase = dims.b ?? 4;
    const rawTriH = dims.h ?? 3;
    const rawLen = dims.l ?? 6;
    const hyp = Math.hypot(rawBase, rawTriH);
    const scale = 1.65 / Math.max(rawBase + rawTriH + hyp, rawLen + 2 * rawTriH);
    const w = rawBase * scale;
    const th = rawTriH * scale;
    const sl = hyp * scale;
    const hl = (rawLen * scale) / 2;
    const hw = w / 2;
    const yOff = -th * 0.4 * f;
    const rightFold = (f * Math.PI) / 2;
    const hypAngle = Math.PI - Math.atan2(th, w);
    const slantFold = f * hypAngle;

    const verts: Vec3[] = [];
    const faces: MeshFace[] = [];
    const addPoly = (pts: Vec3[], tint: MeshFace['tint']) => {
      const start = verts.length;
      for (const pt of pts) verts.push([pt[0], pt[1] + yOff, pt[2]]);
      faces.push({ indices: pts.map((_, i) => start + i), tint });
    };

    // Bottom rectangular face
    addPoly([[-hw, 0, -hl], [hw, 0, -hl], [hw, 0, hl], [-hw, 0, hl]], 'secondary');
    // Left vertical rectangular face (height = th, right angle at x = -hw)
    const rotL = (p: Vec3) => rotatePointAroundAxis(p, [-hw, 0, 0], [0, 0, 1], rightFold);
    addPoly([[-hw, 0, -hl], [-hw, 0, hl], rotL([-hw - th, 0, hl]), rotL([-hw - th, 0, -hl])], 'primary');
    // Right slanted hypotenuse face (width = sl)
    const rotR = (p: Vec3) => rotatePointAroundAxis(p, [hw, 0, 0], [0, 0, -1], slantFold);
    addPoly([[hw, 0, -hl], [hw, 0, hl], rotR([hw + sl, 0, hl]), rotR([hw + sl, 0, -hl])], 'primary');
    // Front & back right-triangle caps hinged along z = -hl and z = +hl
    const rotN = (p: Vec3) => rotatePointAroundAxis(p, [0, 0, -hl], [-1, 0, 0], rightFold);
    addPoly([[-hw, 0, -hl], [hw, 0, -hl], rotN([-hw, 0, -hl - th])], 'accent');
    const rotS = (p: Vec3) => rotatePointAroundAxis(p, [0, 0, hl], [1, 0, 0], rightFold);
    addPoly([[-hw, 0, hl], [hw, 0, hl], rotS([-hw, 0, hl + th])], 'accent');

    return { vertices: verts, faces, showVertices: f > 0.92 };
  }

  // Cylinder wrap unrolling smoothly from flat rectangle + 2 circles (f = 0) into closed cylinder (f = 1)
  const rawR = dims.r ?? 3;
  const rawH = dims.h ?? 6;
  const circ = 2 * Math.PI * rawR;
  const scale = (1.95 - 0.55 * f) / Math.max(circ, rawH + 4 * rawR);
  const r = rawR * scale;
  const h = rawH * scale;
  const W = 2 * Math.PI * r;
  const segs = 24;
  const verts: Vec3[] = [];
  const faces: MeshFace[] = [];

  const thetaMax = Math.max(0.015, f * 2 * Math.PI);
  const Rcurv = W / thetaMax;
  const zShift = -Rcurv * (1 - Math.cos(thetaMax / 2)) * 0.5;

  const topRow: number[] = [];
  const botRow: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const s = (i / segs - 0.5) * W;
    const a = s / Rcurv;
    const x = Rcurv * Math.sin(a);
    const z = Rcurv * (1 - Math.cos(a)) + zShift;
    topRow.push(verts.length);
    verts.push([x, h / 2, z]);
    botRow.push(verts.length);
    verts.push([x, -h / 2, z]);
  }
  for (let i = 0; i < segs; i++) {
    faces.push({ indices: [topRow[i], botRow[i], botRow[i + 1], topRow[i + 1]], tint: 'primary' });
  }

  // Top & bottom circular lids hinging along (0, ±h/2, zShift)
  const lidSegs = 22;
  const lidAngle = (f * Math.PI) / 2;
  const topOrigin: Vec3 = [0, h / 2, zShift];
  const botOrigin: Vec3 = [0, -h / 2, zShift];
  const topCap: number[] = [];
  const botCap: number[] = [];
  for (let i = 0; i < lidSegs; i++) {
    const a = (i / lidSegs) * Math.PI * 2;
    const flatTop: Vec3 = [r * Math.cos(a), h / 2 + r + r * Math.sin(a), zShift];
    const flatBot: Vec3 = [r * Math.cos(a), -h / 2 - r - r * Math.sin(a), zShift];
    topCap.push(verts.length);
    verts.push(rotatePointAroundAxis(flatTop, topOrigin, [1, 0, 0], lidAngle));
    botCap.push(verts.length);
    verts.push(rotatePointAroundAxis(flatBot, botOrigin, [-1, 0, 0], lidAngle));
  }
  faces.push({ indices: topCap, tint: 'accent' });
  faces.push({ indices: botCap, tint: 'accent' });

  return { vertices: verts, faces, showVertices: false };
}

function isDarkMode(): boolean {
  return typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
}

type Canvas3DViewerProps = {
  mesh: SolidMesh;
  ariaLabel: string;
  caption?: string;
  height?: number;
  initialYaw?: number;
  initialPitch?: number;
};

/**
 * Pure HiDPI HTML5 <canvas> interactive 3D mathematical solid & hinged net renderer.
 * Supports pointer drag-to-orbit, accessible keyboard rotation controls, and dark/light themes.
 */
export function Canvas3DViewer({
  mesh,
  ariaLabel,
  caption,
  height = 285,
  initialYaw = 0.62,
  initialPitch = 0.42,
}: Canvas3DViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [yaw, setYaw] = useState(initialYaw);
  const [pitch, setPitch] = useState(initialPitch);
  const [dark, setDark] = useState(isDarkMode);
  const dragRef = useRef<{ active: boolean; x: number; y: number }>({ active: false, x: 0, y: 0 });

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
    const obs = new MutationObserver(() => setDark(isDarkMode()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(280, Math.round(canvas.clientWidth || 440));
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const palette = dark
      ? {
          bg: '#0b1220',
          grid: 'rgba(148, 163, 184, 0.12)',
          primaryRgb: '96, 165, 250',
          secondaryRgb: '45, 212, 191',
          accentRgb: '250, 204, 21',
          edge: '#cbd5e1',
          edgeAccent: '#facc15',
          edgeMuted: 'rgba(148, 163, 184, 0.48)',
          vertex: '#f8fafc',
          vertexStroke: '#1d4ed8',
        }
      : {
          bg: '#f8fafc',
          grid: 'rgba(15, 23, 42, 0.06)',
          primaryRgb: '37, 99, 235',
          secondaryRgb: '15, 118, 110',
          accentRgb: '217, 119, 6',
          edge: '#1e293b',
          edgeAccent: '#b45309',
          edgeMuted: 'rgba(71, 85, 105, 0.44)',
          vertex: '#0f172a',
          vertexStroke: '#ffffff',
        };

    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle spatial reference grid
    ctx.strokeStyle = palette.grid;
    ctx.lineWidth = 1;
    const step = 28;
    for (let x = step; x < width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = step; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const focal = Math.min(width, height) * 0.96;
    const camDist = 3.55;

    const transform = (p: Vec3): Vec3 => {
      const x1 = p[0] * cy + p[2] * sy;
      const z1 = -p[0] * sy + p[2] * cy;
      const y2 = p[1] * cp - z1 * sp;
      const z2 = p[1] * sp + z1 * cp;
      return [x1, y2, z2];
    };

    const project = (t: Vec3): [number, number] => {
      const persp = focal / (camDist - t[2]);
      return [width / 2 + t[0] * persp, height / 2 - t[1] * persp];
    };

    const rotated = mesh.vertices.map(transform);
    const projected = rotated.map(project);
    const lightDir = norm([0.45, 0.72, 0.65]);

    // Depth-sorted translucent shaded faces (Painter's algorithm)
    const sortedFaces = mesh.faces
      .map((face) => {
        const pts = face.indices.map((i) => rotated[i]);
        const avgZ = pts.reduce((sum, p) => sum + p[2], 0) / pts.length;
        const n = pts.length >= 3 ? norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))) : ([0, 0, 1] as Vec3);
        const shade = Math.abs(dot(n, lightDir));
        return { face, avgZ, shade };
      })
      .sort((a, b) => a.avgZ - b.avgZ);

    for (const { face, shade } of sortedFaces) {
      const rgb =
        face.tint === 'accent'
          ? palette.accentRgb
          : face.tint === 'secondary'
            ? palette.secondaryRgb
            : palette.primaryRgb;
      const alpha = 0.24 + shade * 0.36;
      ctx.beginPath();
      face.indices.forEach((idx, i) => {
        const [px, py] = projected[idx];
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(2)})`;
      ctx.fill();
      ctx.strokeStyle = face.tint === 'accent' ? palette.edgeAccent : palette.edge;
      ctx.lineWidth = 1.65;
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    // Smooth curved rings (e.g. sphere latitude & longitude circles)
    if (mesh.curves) {
      for (const curve of mesh.curves) {
        ctx.beginPath();
        curve.points.forEach((pt, i) => {
          const [px, py] = project(transform(pt));
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.strokeStyle =
          curve.style === 'accent'
            ? palette.edgeAccent
            : curve.style === 'primary'
              ? palette.edge
              : palette.edgeMuted;
        ctx.lineWidth = curve.style === 'muted' ? 1.25 : 2.1;
        ctx.stroke();
      }
    }

    // Dimension / radius / height guides
    if (mesh.guides) {
      for (const guide of mesh.guides) {
        const [x1, y1] = project(transform(guide.from));
        const [x2, y2] = project(transform(guide.to));
        ctx.save();
        if (guide.style === 'dashed') ctx.setLineDash([5, 4]);
        ctx.strokeStyle = guide.style === 'accent' ? palette.edgeAccent : palette.edgeMuted;
        ctx.lineWidth = guide.style === 'accent' ? 2.4 : 1.7;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Crisp vertex markers on polyhedra
    if (mesh.showVertices) {
      for (const [px, py] of projected) {
        ctx.beginPath();
        ctx.arc(px, py, 3.6, 0, Math.PI * 2);
        ctx.fillStyle = palette.vertex;
        ctx.fill();
        ctx.strokeStyle = palette.vertexStroke;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
  }, [mesh, yaw, pitch, dark, height]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { active: true, x: event.clientX, y: event.clientY };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    dragRef.current = { active: true, x: event.clientX, y: event.clientY };
    setYaw((prev) => prev + dx * 0.012);
    setPitch((prev) => Math.max(-1.35, Math.min(1.35, prev + dy * 0.012)));
  };

  const handlePointerEnd = () => {
    dragRef.current.active = false;
  };

  return (
    <figure className="od-math-board" role="figure" aria-label={ariaLabel}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={ariaLabel}
        style={{ display: 'block', width: '100%', height, cursor: 'grab', touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      />
      <div className="int-toggle-row" style={{ padding: '8px 12px', justifyContent: 'center' }} role="group" aria-label="Rotate 3D view">
        <button type="button" onClick={() => setYaw((y) => y - 0.45)}>Rotate left</button>
        <button type="button" onClick={() => setYaw((y) => y + 0.45)}>Rotate right</button>
        <button type="button" onClick={() => setPitch((p) => (p > 0.7 ? 0.25 : 1.05))}>Tilt top</button>
        <button type="button" onClick={() => { setYaw(initialYaw); setPitch(initialPitch); }}>Reset view</button>
      </div>
      {caption ? <figcaption className="od-math-caption">{caption}</figcaption> : null}
    </figure>
  );
}
