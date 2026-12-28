import * as THREE from "three";
import type { ExtendedToolType, MiterEdgeSide, MiterPanel, MiterPartEdgeMeta } from "../types";
import { rotateMiterEdgeSide } from "../lib/miterDesigner";
import type { RotDeg } from "../lib/polygonNest";

export interface CutterGeometrySpec {
  toolShape?: ExtendedToolType | string;
  diameterMm: number;
  includedAngleDeg?: number;
  cuttingLengthMm?: number;
  tipFlatWidthMm?: number;
  scale?: number; // world units per mm (e.g. 0.001 for meters in CncCut3DCanvas, 1 for mm in MiterDesignerTab)
  showContactRing?: boolean;
  showSpindleNose?: boolean;
  showFlutes?: boolean;
}

export interface CutterAssembly {
  group: THREE.Group;
  /** Rotating part (cutter tip, flutes, shank) — spin around Y axis during active cuts. */
  rotor: THREE.Group;
  contactRing: THREE.Mesh;
  /** Exact top-of-cut width in mm at a given cut depth (mm). */
  cutWidthAtDepthMm: (depthMm: number) => number;
  /** Cache key describing the physical profile so rebuilds only happen on real tool change. */
  key: string;
}

/** Recursively dispose geometries and materials owned by a Three.js Object3D subtree. */
export function disposeObject3DResources(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((child) => {
    if ((child as THREE.Mesh).geometry) {
      geometries.add((child as THREE.Mesh).geometry);
    }
    const mat = (child as THREE.Mesh).material;
    if (Array.isArray(mat)) mat.forEach((m) => materials.add(m));
    else if (mat) materials.add(mat);
  });
  geometries.forEach((g) => g.dispose());
  materials.forEach((m) => m.dispose());
}

export function cutterSpecKey(spec: CutterGeometrySpec): string {
  const shape = spec.toolShape || "end-mill";
  const d = Number(spec.diameterMm || 6).toFixed(2);
  const ang = Number(spec.includedAngleDeg || (shape === "v-bit" ? 90 : 0)).toFixed(1);
  const len = Number(spec.cuttingLengthMm || 0).toFixed(1);
  const flat = Number(spec.tipFlatWidthMm || 0).toFixed(2);
  const sc = Number(spec.scale || 1).toFixed(5);
  return `${shape}|${d}|${ang}|${len}|${flat}|${sc}|${spec.showSpindleNose !== false ? 1 : 0}`;
}

/**
 * Compute physical top cut width (mm) for a cutter at a given Z cut depth (mm).
 * For a 90° V-bit, width = 2 * depth * tan(45°) + tipFlatWidth = 2 * depth + tipFlatWidth (clamped to diameter).
 */
export function computeCutWidthAtDepthMm(
  diameterMm: number,
  depthMm: number,
  toolShape?: ExtendedToolType | string,
  includedAngleDeg = 90,
  tipFlatWidthMm = 0,
): number {
  const d = Math.max(0.5, Number.isFinite(diameterMm) ? diameterMm : 6);
  const z = Math.max(0, Number.isFinite(depthMm) ? depthMm : 0);
  if (toolShape === "v-bit") {
    const clampedAng = Math.max(15, Math.min(165, Number.isFinite(includedAngleDeg) && includedAngleDeg > 0 ? includedAngleDeg : 90));
    const halfRad = ((clampedAng / 2) * Math.PI) / 180;
    const flat = Math.max(0, Number.isFinite(tipFlatWidthMm) ? tipFlatWidthMm : 0);
    return Math.min(d, 2 * z * Math.tan(halfRad) + flat);
  }
  if (toolShape === "drill") {
    // 118° drill tip taper over the first ~0.3*D depth
    const tipHeight = d * 0.3;
    if (z < tipHeight && tipHeight > 0.1) return Math.max(1, d * (z / tipHeight));
    return d;
  }
  return d;
}

/**
 * Build a multi-part procedural 3D CNC cutter + ER32 collet + spindle nose assembly.
 * Pivot is at the tool tip bottom-center (y = 0); cutting body extends upward (+Y).
 */
export function buildCutterAssembly(spec: CutterGeometrySpec): CutterAssembly {
  const scale = spec.scale ?? 1;
  const shape = (spec.toolShape || "end-mill") as ExtendedToolType | string;
  const diameterMm = Math.max(1, Number.isFinite(spec.diameterMm) ? spec.diameterMm : 6);
  const radius = (diameterMm / 2) * scale;
  const includedAngleDeg =
    shape === "v-bit"
      ? Math.max(15, Math.min(165, Number.isFinite(spec.includedAngleDeg) && spec.includedAngleDeg! > 0 ? spec.includedAngleDeg! : 90))
      : 90;
  const tipFlatMm = Math.max(0, Number.isFinite(spec.tipFlatWidthMm) ? spec.tipFlatWidthMm! : 0);
  const tipFlatR = Math.min(radius * 0.35, (tipFlatMm / 2) * scale);

  const group = new THREE.Group();
  const rotor = new THREE.Group();
  group.add(rotor);

  // Distinct PBR materials for crisp silhouette read & metallic contrast
  const carbideGold = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    metalness: 0.92,
    roughness: 0.18,
  });
  const carbideDark = new THREE.MeshStandardMaterial({
    color: 0x92400e,
    metalness: 0.78,
    roughness: 0.34,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.88,
    roughness: 0.24,
  });
  const colletMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.58,
    roughness: 0.48,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.82,
    roughness: 0.32,
  });
  const accentTipMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    metalness: 0.4,
    roughness: 0.35,
  });

  let topBodyY = 0;

  if (shape === "v-bit") {
    // True 90° (or custom angle) conical V-bit profile
    const halfRad = ((includedAngleDeg / 2) * Math.PI) / 180;
    const idealConeH = ((diameterMm / 2) - tipFlatMm / 2) / Math.max(0.15, Math.tan(halfRad));
    const coneHMm = Math.max(4, Math.min(Math.max(idealConeH, 4), spec.cuttingLengthMm && spec.cuttingLengthMm > 0 ? spec.cuttingLengthMm * 1.15 : idealConeH));
    const coneH = coneHMm * scale;
    const shoulderH = Math.max(3, Math.min(8, diameterMm * 0.14)) * scale;
    const shankR = Math.min(radius * 0.42, 6 * scale); // Ø12mm shank on Ø40mm V90
    const shankH = 26 * scale;

    const lathePts = [
      new THREE.Vector2(0.0001 * scale, 0),
      new THREE.Vector2(Math.max(0.0001 * scale, tipFlatR), 0),
      new THREE.Vector2(radius, coneH),
      new THREE.Vector2(radius, coneH + shoulderH),
      new THREE.Vector2(radius * 0.94, coneH + shoulderH + 1.4 * scale),
      new THREE.Vector2(shankR, coneH + shoulderH + 4.5 * scale),
      new THREE.Vector2(shankR, coneH + shoulderH + shankH),
      new THREE.Vector2(0.0001 * scale, coneH + shoulderH + shankH),
    ];
    const vCone = new THREE.Mesh(new THREE.LatheGeometry(lathePts, 32), carbideGold);
    vCone.castShadow = true;
    rotor.add(vCone);

    // Subtle red laser ring right at the bevel crown edge so operator reads Ø40mm diameter clearly
    const crownBand = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.995, Math.max(0.35 * scale, radius * 0.032), 8, 32),
      accentTipMat,
    );
    crownBand.rotation.x = Math.PI / 2;
    crownBand.position.y = coneH;
    rotor.add(crownBand);

    // Two opposing braised carbide insert wings so rotation is unmistakably clear
    if (spec.showFlutes !== false) {
      const slopeLen = Math.hypot(radius - tipFlatR, coneH);
      const wingThick = Math.max(0.8 * scale, radius * 0.07);
      const wingDepth = Math.max(1.2 * scale, radius * 0.11);
      const slopeAngle = Math.atan2(radius - tipFlatR, coneH);
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(
          new THREE.BoxGeometry(wingDepth, slopeLen * 0.92, wingThick),
          carbideDark,
        );
        wing.position.set(side * (radius * 0.5 + tipFlatR * 0.5), coneH * 0.5, 0);
        wing.rotation.z = -side * slopeAngle;
        rotor.add(wing);
      }
    }

    // Hardened steel upper shank collar
    const shankMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(shankR * 1.03, shankR * 1.03, shankH * 0.8, 20),
      steelMat,
    );
    shankMesh.position.y = coneH + shoulderH + 4.5 * scale + shankH * 0.4;
    rotor.add(shankMesh);

    topBodyY = coneH + shoulderH + shankH;
  } else if (shape === "hand") {
    // Double-Curve Finger-Pull Profile Bit (e.g. T12 Ø31.75mm, 13/16" / 20.6mm height, R 3/16" nose, 1/2" shank)
    const cutH = Math.max(14, spec.cuttingLengthMm || 20.6) * scale;
    const shankR = Math.min(radius * 0.55, 6.35 * scale); // Ø12.7mm (1/2") shank
    const shankH = 30 * scale;
    const heelR = radius * 0.94;
    const coveMinR = radius * 0.68; // concave finger-pull recess
    const noseR = radius; // full outer radius at R 3/16" upper rounded lip

    // Trace cross-section from bottom tip (y = 0, facing workpiece bottom) upward to upper shank collar:
    //  - 0..22%: convex rounded bullnose lip (R 3/16")
    //  - 22..72%: deep concave finger-pull cove scoop
    //  - 72..100%: straight lower cutting heel & body shoulder
    const lathePts: THREE.Vector2[] = [
      new THREE.Vector2(0.0001 * scale, 0),
      new THREE.Vector2(radius * 0.62, 0),
      // Upper rounded convex bead (bullnose R 3/16")
      new THREE.Vector2(radius * 0.86, cutH * 0.04),
      new THREE.Vector2(noseR * 0.98, cutH * 0.12),
      new THREE.Vector2(noseR, cutH * 0.21),
      new THREE.Vector2(noseR * 0.94, cutH * 0.30),
      // Deep concave finger-pull cove curve
      new THREE.Vector2(radius * 0.80, cutH * 0.39),
      new THREE.Vector2(coveMinR * 1.03, cutH * 0.48),
      new THREE.Vector2(coveMinR, cutH * 0.57),
      new THREE.Vector2(coveMinR * 1.06, cutH * 0.65),
      new THREE.Vector2(radius * 0.82, cutH * 0.72),
      // Straight vertical heel + flange shoulder
      new THREE.Vector2(heelR, cutH * 0.76),
      new THREE.Vector2(heelR, cutH * 0.96),
      new THREE.Vector2(radius * 0.92, cutH),
      new THREE.Vector2(shankR, cutH + 2.5 * scale),
      new THREE.Vector2(shankR, cutH + shankH),
      new THREE.Vector2(0.0001 * scale, cutH + shankH),
    ];
    const bodyMesh = new THREE.Mesh(new THREE.LatheGeometry(lathePts, 36), carbideGold);
    bodyMesh.castShadow = true;
    rotor.add(bodyMesh);

    // Subtle red measurement ring at the full outer radius of the bullnose curve
    const lipBand = new THREE.Mesh(
      new THREE.TorusGeometry(noseR * 0.995, Math.max(0.35 * scale, radius * 0.03), 8, 32),
      accentTipMat,
    );
    lipBand.rotation.x = Math.PI / 2;
    lipBand.position.y = cutH * 0.21;
    rotor.add(lipBand);

    // Two opposing carbide cutting-wing blades so the profile silhouette & spin read clearly
    if (spec.showFlutes !== false) {
      const wingThick = Math.max(1.2 * scale, radius * 0.09);
      const wingShape = new THREE.Shape();
      wingShape.moveTo(shankR * 0.4, 0);
      wingShape.lineTo(radius * 0.62, 0);
      wingShape.quadraticCurveTo(noseR * 1.02, cutH * 0.08, noseR, cutH * 0.21);
      wingShape.quadraticCurveTo(noseR * 0.92, cutH * 0.34, coveMinR, cutH * 0.56);
      wingShape.quadraticCurveTo(radius * 0.72, cutH * 0.70, heelR, cutH * 0.76);
      wingShape.lineTo(heelR, cutH * 0.96);
      wingShape.lineTo(shankR * 0.4, cutH * 0.96);
      wingShape.closePath();

      const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: wingThick, bevelEnabled: false });
      wingGeo.translate(0, 0, -wingThick / 2);
      for (const side of [0, Math.PI]) {
        const wing = new THREE.Mesh(wingGeo, carbideDark);
        wing.rotation.y = side;
        wing.castShadow = true;
        rotor.add(wing);
      }
    }

    // Polished 1/2" (12.7mm) steel shank sleeve
    const shankMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(shankR * 1.02, shankR * 1.02, shankH * 0.92, 24),
      steelMat,
    );
    shankMesh.position.y = cutH + 2.5 * scale + shankH * 0.46;
    rotor.add(shankMesh);

    topBodyY = cutH + shankH;
  } else if (shape === "hinge-boring") {
    // Ø35mm Forstner hinge boring head with center brad spur + wide rim + arbor
    const headH = Math.max(10, Math.min(18, spec.cuttingLengthMm || 14)) * scale;
    const spurH = Math.max(2, diameterMm * 0.08) * scale;
    const arborR = Math.min(radius * 0.32, 5 * scale);
    const arborH = 26 * scale;

    const spur = new THREE.Mesh(new THREE.ConeGeometry(Math.max(1.2 * scale, radius * 0.12), spurH, 12), carbideGold);
    spur.rotation.x = Math.PI;
    spur.position.y = spurH / 2;
    rotor.add(spur);

    const head = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.98, headH, 28), steelMat);
    head.position.y = spurH + headH / 2;
    head.castShadow = true;
    rotor.add(head);

    // Carbide bottom cutting ring & outer spurs
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 0.92, Math.max(0.8 * scale, radius * 0.08), 8, 28),
      carbideGold,
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = spurH * 0.9;
    rotor.add(rim);

    const arbor = new THREE.Mesh(new THREE.CylinderGeometry(arborR, arborR, arborH, 16), colletMat);
    arbor.position.y = spurH + headH + arborH / 2;
    rotor.add(arbor);

    topBodyY = spurH + headH + arborH;
  } else if (shape === "drill") {
    // Pointed brad-point / 118° twist drill bit
    const tipH = Math.max(1.4 * scale, radius * 0.65);
    const fluteH = Math.max(18, spec.cuttingLengthMm || 30) * scale;
    const shankH = 18 * scale;

    const tip = new THREE.Mesh(new THREE.ConeGeometry(radius, tipH, 16), steelMat);
    tip.rotation.x = Math.PI;
    tip.position.y = tipH / 2;
    tip.castShadow = true;
    rotor.add(tip);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.98, fluteH, 16), steelMat);
    body.position.y = tipH + fluteH / 2;
    body.castShadow = true;
    rotor.add(body);

    // Two dark oxide twist indicator collars / flutes
    if (spec.showFlutes !== false) {
      for (let i = 0; i < 4; i++) {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(radius * 1.01, Math.max(0.28 * scale, radius * 0.09), 6, 16),
          colletMat,
        );
        band.rotation.x = Math.PI / 2 + 0.35;
        band.position.y = tipH + ((i + 0.6) / 4) * (fluteH * 0.85);
        rotor.add(band);
      }
    }

    const shank = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.02, radius * 1.02, shankH, 16), carbideDark);
    shank.position.y = tipH + fluteH + shankH / 2;
    rotor.add(shank);

    topBodyY = tipH + fluteH + shankH;
  } else {
    // Fluted Carbide End Mill / Compression / Upcut / Downcut / Ball-Nose
    const cutH = Math.max(16, spec.cuttingLengthMm || Math.max(22, diameterMm * 3)) * scale;
    const shankR = Math.max(radius, 3 * scale);
    const shankH = 22 * scale;
    const isBall = shape === "ball-nose";

    const bodyOffset = isBall ? radius : 0;
    if (isBall) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 12), carbideGold);
      ball.position.y = radius;
      ball.castShadow = true;
      rotor.add(ball);
    }

    const cutter = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius * 0.98, Math.max(2 * scale, cutH - bodyOffset), 20),
      carbideGold,
    );
    cutter.position.y = bodyOffset + (cutH - bodyOffset) / 2;
    cutter.castShadow = true;
    rotor.add(cutter);

    if (spec.showFlutes !== false) {
      const fluteCount = diameterMm >= 8 ? 3 : 2;
      for (let i = 0; i < fluteCount; i++) {
        const ang = (i / fluteCount) * Math.PI * 2;
        const ridge = new THREE.Mesh(
          new THREE.BoxGeometry(Math.max(0.45 * scale, radius * 0.22), Math.max(2 * scale, cutH * 0.88), Math.max(0.45 * scale, radius * 0.22)),
          carbideDark,
        );
        ridge.position.set(
          Math.cos(ang) * radius * 0.88,
          bodyOffset + (cutH - bodyOffset) * 0.5,
          Math.sin(ang) * radius * 0.88,
        );
        ridge.rotation.y = ang;
        rotor.add(ridge);
      }
    }

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(shankR, radius, 4 * scale, 16), steelMat);
    neck.position.y = cutH + 2 * scale;
    rotor.add(neck);

    const shank = new THREE.Mesh(new THREE.CylinderGeometry(shankR, shankR, shankH, 18), steelMat);
    shank.position.y = cutH + 4 * scale + shankH / 2;
    rotor.add(shank);

    topBodyY = cutH + 4 * scale + shankH;
  }

  // Shared ER32 Collet Nut + ISO30 Spindle Nose
  if (spec.showSpindleNose !== false) {
    const colletRTop = Math.max(14 * scale, radius * 1.15);
    const colletRBot = Math.max(10.5 * scale, radius * 0.92);
    const colletH = 18 * scale;
    const colletNut = new THREE.Mesh(
      new THREE.CylinderGeometry(colletRTop, colletRBot, colletH, 6), // hexagonal ER32 nut
      colletMat,
    );
    colletNut.position.y = topBodyY + colletH / 2;
    rotor.add(colletNut);

    const taperH = 16 * scale;
    const taper = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.max(22 * scale, colletRTop * 1.25), colletRTop * 1.04, taperH, 24),
      ringMat,
    );
    taper.position.y = topBodyY + colletH + taperH / 2;
    group.add(taper);

    const spindleH = 38 * scale;
    const spindleNose = new THREE.Mesh(
      new THREE.CylinderGeometry(Math.max(28 * scale, colletRTop * 1.55), Math.max(24 * scale, colletRTop * 1.32), spindleH, 24),
      steelMat,
    );
    spindleNose.position.y = topBodyY + colletH + taperH + spindleH / 2;
    group.add(spindleNose);
  }

  const contactRing = new THREE.Mesh(
    new THREE.RingGeometry(Math.max(0.8 * scale, radius * 1.06), Math.max(1.8 * scale, radius * 1.26), 32),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.78 }),
  );
  contactRing.rotation.x = -Math.PI / 2;
  contactRing.position.y = 0.6 * scale;
  contactRing.visible = spec.showContactRing !== false;
  group.add(contactRing);

  return {
    group,
    rotor,
    contactRing,
    cutWidthAtDepthMm: (depthMm: number) =>
      computeCutWidthAtDepthMm(diameterMm, depthMm, shape, includedAngleDeg, tipFlatMm),
    key: cutterSpecKey(spec),
  };
}

function edgeInsetMm(
  thicknessMm: number,
  skinThicknessMm: number,
  miterAngleDeg: number,
  maxHalfSpanMm: number,
): number {
  const cutDepth = Math.max(0.5, thicknessMm - Math.max(0, skinThicknessMm));
  const ang = Math.max(5, Math.min(85, Number.isFinite(miterAngleDeg) ? miterAngleDeg : 45));
  const rad = (ang * Math.PI) / 180;
  // For a 45° bevel, tan(45°) = 1 -> inset equals cutDepth
  const inset = cutDepth * Math.tan(rad);
  return Math.max(0, Math.min(Math.max(0, maxHalfSpanMm - 1), inset));
}

/**
 * Builds a real chamfered/beveled MDF panel BufferGeometry where every edge marked
 * `miter-45` physically slopes inward at its miter angle on the chosen face (front or back),
 * leaving a real bottom skin lip when `skinThicknessMm > 0`.
 */
export function createBeveledMiterPanelGeometry(
  panel: MiterPanel,
  skinThicknessMm = 0,
  scale = 1,
): THREE.BufferGeometry {
  const hw = (panel.finishedW / 2) * scale;
  const hh = (panel.finishedH / 2) * scale;
  const t = Math.max(2, panel.thickness);
  const ht = (t / 2) * scale;
  const skin = Math.max(0, Math.min(t - 0.5, skinThicknessMm));

  // Skin plane sits at z = -ht + skin*scale (if bevelFace is "front") or z = +ht - skin*scale (if bevelFace is "back")
  const getEdgeInset = (side: MiterEdgeSide, face: "front" | "back", halfSpanMm: number) => {
    const e = panel.edges[side];
    if (e.mode !== "miter-45") return 0;
    const isFront = e.bevelFace === "front";
    if ((face === "front" && !isFront) || (face === "back" && isFront)) return 0;
    return edgeInsetMm(t, skin, e.miterAngleDeg, halfSpanMm) * scale;
  };

  const fL = getEdgeInset("left", "front", panel.finishedW / 2);
  const fR = getEdgeInset("right", "front", panel.finishedW / 2);
  const fB = getEdgeInset("bottom", "front", panel.finishedH / 2);
  const fT = getEdgeInset("top", "front", panel.finishedH / 2);

  const bL = getEdgeInset("left", "back", panel.finishedW / 2);
  const bR = getEdgeInset("right", "back", panel.finishedW / 2);
  const bB = getEdgeInset("bottom", "back", panel.finishedH / 2);
  const bT = getEdgeInset("top", "back", panel.finishedH / 2);

  // If skin > 0, build a 2-tier prism (skin band stays vertical, cut zone slopes at 45°)!
  if (skin > 0.2) {
    const hasFront = fL > 0 || fR > 0 || fB > 0 || fT > 0;
    const hasBack = bL > 0 || bR > 0 || bB > 0 || bT > 0;
    const zSkinBack = hasBack && !hasFront ? ht - skin * scale : -ht + skin * scale;

    if (hasFront !== hasBack) {
      const topZ = hasFront ? ht : -ht;
      const botZ = hasFront ? -ht : ht;
      const midZ = hasFront ? zSkinBack : ht - skin * scale;
      const iL = hasFront ? fL : bL;
      const iR = hasFront ? fR : bR;
      const iB = hasFront ? fB : bB;
      const iT = hasFront ? fT : bT;

      const v = [
        // 0..3 top (beveled)
        [-hw + iL, -hh + iB, topZ],
        [hw - iR, -hh + iB, topZ],
        [hw - iR, hh - iT, topZ],
        [-hw + iL, hh - iT, topZ],
        // 4..7 mid (skin edge - full blank size)
        [-hw, -hh, midZ],
        [hw, -hh, midZ],
        [hw, hh, midZ],
        [-hw, hh, midZ],
        // 8..11 bottom (full blank size)
        [-hw, -hh, botZ],
        [hw, -hh, botZ],
        [hw, hh, botZ],
        [-hw, hh, botZ],
      ];

      const quads: [number, number, number, number][] = hasFront
        ? [
            [0, 1, 2, 3], // front beveled face
            [9, 8, 11, 10], // back full face
            // 45° bevel slopes
            [4, 5, 1, 0],
            [2, 6, 7, 3],
            [4, 0, 3, 7],
            [1, 5, 6, 2],
            // Vertical skin band
            [8, 9, 5, 4],
            [6, 10, 11, 7],
            [8, 4, 7, 11],
            [5, 9, 10, 6],
          ]
        : [
            [1, 0, 3, 2],
            [8, 9, 10, 11],
            [5, 4, 0, 1],
            [6, 2, 3, 7],
            [0, 4, 7, 3],
            [5, 1, 2, 6],
            [9, 8, 4, 5],
            [10, 6, 7, 11],
            [4, 8, 11, 7],
            [9, 5, 6, 10],
          ];

      const positions: number[] = [];
      for (const [a, b, c, d] of quads) {
        positions.push(...v[a], ...v[b], ...v[c], ...v[a], ...v[c], ...v[d]);
      }
      const geom = new THREE.BufferGeometry();
      geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      geom.computeVertexNormals();
      return geom;
    }
  }

  // Full-depth bevel prism: 0..3 front CCW (BL, BR, TR, TL), 4..7 back CCW
  const v = [
    [-hw + fL, -hh + fB, ht],
    [hw - fR, -hh + fB, ht],
    [hw - fR, hh - fT, ht],
    [-hw + fL, hh - fT, ht],
    [-hw + bL, -hh + bB, -ht],
    [hw - bR, -hh + bB, -ht],
    [hw - bR, hh - bT, -ht],
    [-hw + bL, hh - bT, -ht],
  ];
  const quads: [number, number, number, number][] = [
    [0, 1, 2, 3],
    [5, 4, 7, 6],
    [4, 5, 1, 0],
    [2, 6, 7, 3],
    [4, 0, 3, 7],
    [1, 5, 6, 2],
  ];
  const positions: number[] = [];
  for (const [a, b, c, d] of quads) {
    positions.push(...v[a], ...v[b], ...v[c], ...v[a], ...v[c], ...v[d]);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}

/**
 * Builds a finished 3D cut-out part solid in sheet-local coordinates (origin bottom-left (0,0),
 * Z from 0 at spoilboard bottom to +thickness at top surface), with real 45° sloped bevels
 * on any side carrying a `miter-45` operation (already rotated/mirrored for the placed part).
 * Returned geometry is in Y-up Three.js space after converting sheet (u,v,z) -> (u, z, -v).
 */
export function createBeveledSheetPartGeometry(
  wMm: number,
  hMm: number,
  thicknessMm: number,
  miterEdges: MiterPartEdgeMeta[] | undefined,
  rotDeg: RotDeg,
  mirrorX = false,
  mirrorY = false,
  scale = 0.001,
): THREE.BufferGeometry {
  const w = Math.max(2, wMm) * scale;
  const h = Math.max(2, hMm) * scale;
  const t = Math.max(2, thicknessMm);
  const ts = t * scale;

  // Map each local miter edge to its sheet-space side (bottom/right/top/left)
  const insetTop: Record<MiterEdgeSide, number> = { top: 0, right: 0, bottom: 0, left: 0 };
  let skinMm = 0;

  for (const meta of miterEdges ?? []) {
    if (meta.mode !== "miter-45") continue;
    let rs = rotateMiterEdgeSide(meta.side, rotDeg);
    if (mirrorX) {
      if (rs === "left") rs = "right";
      else if (rs === "right") rs = "left";
    }
    if (mirrorY) {
      if (rs === "top") rs = "bottom";
      else if (rs === "bottom") rs = "top";
    }
    const maxHalf = rs === "left" || rs === "right" ? wMm / 2 : hMm / 2;
    const edgeSkin = Math.max(0, Number.isFinite(meta.skinThicknessMm) ? meta.skinThicknessMm : 0);
    skinMm = Math.max(skinMm, edgeSkin);
    insetTop[rs] = Math.max(
      insetTop[rs],
      edgeInsetMm(t, edgeSkin, meta.miterAngleDeg ?? 45, maxHalf) * scale,
    );
  }

  const skinS = Math.min(ts - 0.0005, Math.max(0, skinMm * scale));
  const toYUp = (x: number, y: number, z: number): [number, number, number] => [x, z, -y];

  // Top face (z = ts) inset by miter bevels; mid face (z = skinS) full footprint; bottom face (z = 0) full footprint
  const topVerts = [
    toYUp(insetTop.left, insetTop.bottom, ts),
    toYUp(w - insetTop.right, insetTop.bottom, ts),
    toYUp(w - insetTop.right, h - insetTop.top, ts),
    toYUp(insetTop.left, h - insetTop.top, ts),
  ];
  const botVerts = [
    toYUp(0, 0, 0),
    toYUp(w, 0, 0),
    toYUp(w, h, 0),
    toYUp(0, h, 0),
  ];

  const pushQuad = (pos: number[], a: [number, number, number], b: [number, number, number], c: [number, number, number], d: [number, number, number]) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  };

  const positions: number[] = [];
  // Top face (CCW viewed from +Y)
  pushQuad(positions, topVerts[0], topVerts[1], topVerts[2], topVerts[3]);
  // Bottom face
  pushQuad(positions, botVerts[1], botVerts[0], botVerts[3], botVerts[2]);

  if (skinS > 0.0002) {
    const midVerts = [
      toYUp(0, 0, skinS),
      toYUp(w, 0, skinS),
      toYUp(w, h, skinS),
      toYUp(0, h, skinS),
    ];
    // 45° bevel slopes from midVerts to topVerts
    pushQuad(positions, midVerts[0], midVerts[1], topVerts[1], topVerts[0]);
    pushQuad(positions, midVerts[1], midVerts[2], topVerts[2], topVerts[1]);
    pushQuad(positions, midVerts[2], midVerts[3], topVerts[3], topVerts[2]);
    pushQuad(positions, midVerts[3], midVerts[0], topVerts[0], topVerts[3]);
    // Vertical skin band from botVerts to midVerts
    pushQuad(positions, botVerts[0], botVerts[1], midVerts[1], midVerts[0]);
    pushQuad(positions, botVerts[1], botVerts[2], midVerts[2], midVerts[1]);
    pushQuad(positions, botVerts[2], botVerts[3], midVerts[3], midVerts[2]);
    pushQuad(positions, botVerts[3], botVerts[0], midVerts[0], midVerts[3]);
  } else {
    pushQuad(positions, botVerts[0], botVerts[1], topVerts[1], topVerts[0]);
    pushQuad(positions, botVerts[1], botVerts[2], topVerts[2], topVerts[1]);
    pushQuad(positions, botVerts[2], botVerts[3], topVerts[3], topVerts[2]);
    pushQuad(positions, botVerts[3], botVerts[0], topVerts[0], topVerts[3]);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.computeVertexNormals();
  return geom;
}
