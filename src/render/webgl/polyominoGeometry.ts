// Seamless 2D Polyomino Contour Tracer & Extruded Mesh + Bold Ink Ribbon Builder.
// Merges all cells of a BlockGroup into clean seamless polyomino silhouettes with true multi-pixel ink borders.

import * as THREE from 'three';

interface Point2 {
  x: number;
  y: number;
}

/**
 * Traces exact outer & hole polygon loops from a set of unit grid cells via half-edge cancellation.
 */
function tracePolyominoLoops(cells: ReadonlyArray<readonly [number, number]>): Point2[][] {
  const directedEdges = new Map<string, Point2[]>();
  const edgeSet = new Set<string>();

  const addEdge = (x1: number, y1: number, x2: number, y2: number): void => {
    const rev = `${x2},${y2}->${x1},${y1}`;
    if (edgeSet.has(rev)) {
      edgeSet.delete(rev);
    } else {
      edgeSet.add(`${x1},${y1}->${x2},${y2}`);
    }
  };

  // Emit CCW boundary edges for each 1x1 cell
  for (const [cx, cy] of cells) {
    addEdge(cx, cy, cx + 1, cy);
    addEdge(cx + 1, cy, cx + 1, cy + 1);
    addEdge(cx + 1, cy + 1, cx, cy + 1);
    addEdge(cx, cy + 1, cx, cy);
  }

  for (const key of edgeSet) {
    const [a, b] = key.split('->') as [string, string];
    const [x2, y2] = b.split(',').map(Number) as [number, number];
    let list = directedEdges.get(a);
    if (!list) {
      list = [];
      directedEdges.set(a, list);
    }
    list.push({ x: x2, y: y2 });
  }

  const loops: Point2[][] = [];
  const used = new Set<string>();

  for (const startEdge of edgeSet) {
    if (used.has(startEdge)) continue;
    const [a, b] = startEdge.split('->') as [string, string];
    const [sx, sy] = a.split(',').map(Number) as [number, number];
    const [nx, ny] = b.split(',').map(Number) as [number, number];

    const loop: Point2[] = [{ x: sx, y: sy }];
    used.add(startEdge);

    let prevX = sx;
    let prevY = sy;
    let curX = nx;
    let curY = ny;

    let guard = 0;
    while ((curX !== sx || curY !== sy) && guard++ < 512) {
      loop.push({ x: curX, y: curY });
      const curKey = `${curX},${curY}`;
      const candidates = (directedEdges.get(curKey) ?? []).filter(
        (pt) => !used.has(`${curX},${curY}->${pt.x},${pt.y}`),
      );
      if (candidates.length === 0) break;

      let chosen = candidates[0]!;
      if (candidates.length > 1) {
        // Resolve vertex pinch by preferring the rightmost turn so loops never cross
        const inDx = curX - prevX;
        const inDy = curY - prevY;
        let bestScore = -Infinity;
        for (const pt of candidates) {
          const outDx = pt.x - curX;
          const outDy = pt.y - curY;
          const cross = inDx * outDy - inDy * outDx;
          const dot = inDx * outDx + inDy * outDy;
          const score = cross < 0 ? 3 : dot > 0 ? 2 : 1;
          if (score > bestScore) {
            bestScore = score;
            chosen = pt;
          }
        }
      }

      used.add(`${curX},${curY}->${chosen.x},${chosen.y}`);
      prevX = curX;
      prevY = curY;
      curX = chosen.x;
      curY = chosen.y;
    }

    if (loop.length >= 3) {
      // Remove redundant collinear vertices along straight segments
      const simplified: Point2[] = [];
      for (let i = 0; i < loop.length; i++) {
        const p0 = loop[(i - 1 + loop.length) % loop.length]!;
        const p1 = loop[i]!;
        const p2 = loop[(i + 1) % loop.length]!;
        const cross = (p1.x - p0.x) * (p2.y - p1.y) - (p1.y - p0.y) * (p2.x - p1.x);
        if (cross !== 0) simplified.push(p1);
      }
      if (simplified.length >= 3) loops.push(simplified);
    }
  }

  return loops;
}

function signedArea(loop: ReadonlyArray<Point2>): number {
  let a = 0;
  for (let i = 0; i < loop.length; i++) {
    const p1 = loop[i]!;
    const p2 = loop[(i + 1) % loop.length]!;
    a += p1.x * p2.y - p2.x * p1.y;
  }
  return a * 0.5;
}

function pointInPolygon(pt: Point2, poly: ReadonlyArray<Point2>): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]!.x;
    const yi = poly[i]!.y;
    const xj = poly[j]!.x;
    const yj = poly[j]!.y;
    const intersect =
      yi > pt.y !== yj > pt.y && pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Builds a thickened quad-ribbon geometry along 2D perimeter loops at z = zPlane.
 * Guarantees crisp multi-pixel storybook ink borders on every mobile & desktop GPU.
 */
function buildInkRibbonGeometry(loops: Point2[][], thickness: number, zPlane: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const half = thickness * 0.5;

  for (const loop of loops) {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i]!;
      const b = loop[(i + 1) % loop.length]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 1e-5) continue;
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy * half;
      const ny = ux * half;
      // Extend endpoints by half thickness so 90-degree corners join cleanly with crisp square caps
      const ax = a.x - ux * half;
      const ay = a.y - uy * half;
      const bx = b.x + ux * half;
      const by = b.y + uy * half;

      const x0 = ax - nx;
      const y0 = ay - ny;
      const x1 = ax + nx;
      const y1 = ay + ny;
      const x2 = bx + nx;
      const y2 = by + ny;
      const x3 = bx - nx;
      const y3 = by - ny;

      positions.push(
        x0, y0, zPlane,
        x3, y3, zPlane,
        x2, y2, zPlane,
        x0, y0, zPlane,
        x2, y2, zPlane,
        x1, y1, zPlane,
      );
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

export interface PolyominoBuildResult {
  readonly extrudeGeo: THREE.ExtrudeGeometry;
  readonly inkRibbonGeo: THREE.BufferGeometry;
  readonly grabRimGeo: THREE.BufferGeometry;
  readonly cornerStuds: ReadonlyArray<readonly [number, number]>;
  readonly topCells: ReadonlyArray<readonly [number, number]>;
}

/**
 * Builds one seamless ExtrudeGeometry (z = 0..1) + crisp ink ribbon + grab glow ribbon + corner studs
 * for a BlockGroup's cells.
 */
export function buildPolyominoMeshes(
  cells: ReadonlyArray<readonly [number, number]>,
): PolyominoBuildResult {
  const loops = tracePolyominoLoops(cells);
  const outers: Array<{ loop: Point2[]; shape: THREE.Shape }> = [];
  const holes: Point2[][] = [];

  for (const loop of loops) {
    if (signedArea(loop) > 0) {
      const shape = new THREE.Shape();
      shape.moveTo(loop[0]!.x, loop[0]!.y);
      for (let i = 1; i < loop.length; i++) shape.lineTo(loop[i]!.x, loop[i]!.y);
      shape.closePath();
      outers.push({ loop, shape });
    } else {
      holes.push(loop);
    }
  }

  for (const h of holes) {
    const sample = h[0]!;
    const parent = outers.find((o) => pointInPolygon(sample, o.loop));
    if (parent) {
      const path = new THREE.Path();
      path.moveTo(h[0]!.x, h[0]!.y);
      for (let i = 1; i < h.length; i++) path.lineTo(h[i]!.x, h[i]!.y);
      path.closePath();
      parent.shape.holes.push(path);
    }
  }

  const shapes = outers.map((o) => o.shape);
  const bevel = 0.032;
  const extrudeGeo = new THREE.ExtrudeGeometry(shapes, {
    depth: 1 - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 2,
  });
  extrudeGeo.translate(0, 0, bevel);

  // Normalize UVs cleanly: front/back faces get smooth 0..1 box gradient; side walls map V directly to Z [0..1]
  // so depth-crease AO (z=0 dark -> z=1 sunlit) never stretches or distorts!
  extrudeGeo.computeBoundingBox();
  const bb = extrudeGeo.boundingBox!;
  const spanX = Math.max(1, bb.max.x - bb.min.x);
  const spanY = Math.max(1, bb.max.y - bb.min.y);
  const posAttr = extrudeGeo.getAttribute('position') as THREE.BufferAttribute;
  const normAttr = extrudeGeo.getAttribute('normal') as THREE.BufferAttribute;
  const uvAttr = extrudeGeo.getAttribute('uv') as THREE.BufferAttribute;

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const nz = Math.abs(normAttr.getZ(i));
    if (nz > 0.65) {
      // Front/back face UV in [0..1] across polyomino bounds
      uvAttr.setXY(i, (x - bb.min.x) / spanX, (y - bb.min.y) / spanY);
    } else {
      // Extruded side face: U = horizontal/vertical coordinate, V = Z [0..1] for depth-crease AO!
      uvAttr.setXY(i, (x + y) * 0.5, THREE.MathUtils.clamp(z, 0, 1));
    }
  }
  uvAttr.needsUpdate = true;

  const inkRibbonGeo = buildInkRibbonGeometry(loops, 0.055, 1.006);
  const grabRimGeo = buildInkRibbonGeometry(loops, 0.095, 1.014);

  // Collect decorative inset corner studs at outer convex 90° corners (storybook craft detail!)
  const cellSet = new Set(cells.map(([x, y]) => `${x},${y}`));
  const cornerStuds: Array<readonly [number, number]> = [];
  const topCells: Array<readonly [number, number]> = [];

  for (const [cx, cy] of cells) {
    const hasTop = cellSet.has(`${cx},${cy + 1}`);
    const hasBot = cellSet.has(`${cx},${cy - 1}`);
    const hasLeft = cellSet.has(`${cx - 1},${cy}`);
    const hasRight = cellSet.has(`${cx + 1},${cy}`);

    if (!hasTop) topCells.push([cx, cy]);

    if (!hasTop && !hasLeft) cornerStuds.push([cx + 0.14, cy + 0.86]);
    if (!hasTop && !hasRight) cornerStuds.push([cx + 0.86, cy + 0.86]);
    if (!hasBot && !hasLeft) cornerStuds.push([cx + 0.14, cy + 0.14]);
    if (!hasBot && !hasRight) cornerStuds.push([cx + 0.86, cy + 0.14]);
  }

  return { extrudeGeo, inkRibbonGeo, grabRimGeo, cornerStuds, topCells };
}
