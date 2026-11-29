import * as THREE from "three";

export type PoseId =
  | "stand" | "lean_wall" | "crouch_ball" | "flat_floor" | "arms_up" | "side_profile"
  | "hug_pillar" | "t_pose" | "sit" | "kneel" | "peek_low" | "stretch" | "crate_huddle" | "wall_press"
  | "fold_plant" | "fold_bush" | "fold_table" | "fold_stall" | "fold_crate" | "fold_pallet" | "fold_barrel" | "fold_vent" | "fold_billboard" | "fold_cabinet" | "fold_pillar" | "fold_stone"
  | "fold_sack" | "fold_locker" | "fold_sign" | "fold_tire" | "fold_planter" | "fold_bench";

export type DisguiseKind = "plant" | "bush" | "table" | "stall" | "crate" | "pallet" | "barrel" | "vent" | "billboard" | "cabinet" | "pillar" | "stone" | "sack" | "locker" | "sign" | "tire" | "planter" | "bench";

export type PoseDef = {
  id: PoseId;
  label: string;
  key?: string;
  halfH: number;
  radius: number;
  eye: number;
  speedMul: number;
  canJump: boolean;
  camoShape: "stand" | "crouch" | "prone" | "tuck" | "wide" | "lean" | "disguise";
};

export const POSES: PoseDef[] = [
  { id: "stand", label: "Stand", key: "1", halfH: 0.6, radius: 0.35, eye: 1.6, speedMul: 1, canJump: true, camoShape: "stand" },
  { id: "lean_wall", label: "Lean Wall", key: "2", halfH: 0.58, radius: 0.34, eye: 1.55, speedMul: 0.9, canJump: true, camoShape: "lean" },
  { id: "crouch_ball", label: "Crouch Ball", key: "3", halfH: 0.28, radius: 0.38, eye: 0.95, speedMul: 0.5, canJump: false, camoShape: "crouch" },
  { id: "flat_floor", label: "Flat Floor", key: "4", halfH: 0.14, radius: 0.34, eye: 0.5, speedMul: 0.35, canJump: false, camoShape: "prone" },
  { id: "arms_up", label: "Arms Up", key: "5", halfH: 0.72, radius: 0.33, eye: 1.85, speedMul: 0.85, canJump: true, camoShape: "wide" },
  { id: "side_profile", label: "Side Profile", key: "6", halfH: 0.58, radius: 0.28, eye: 1.55, speedMul: 0.9, canJump: true, camoShape: "lean" },
  { id: "hug_pillar", label: "Hug Pillar", key: "7", halfH: 0.56, radius: 0.32, eye: 1.45, speedMul: 0.8, canJump: false, camoShape: "tuck" },
  { id: "t_pose", label: "T-Pose", key: "8", halfH: 0.6, radius: 0.5, eye: 1.6, speedMul: 0.75, canJump: true, camoShape: "wide" },
  { id: "sit", label: "Sit", key: "9", halfH: 0.32, radius: 0.36, eye: 1.0, speedMul: 0.45, canJump: false, camoShape: "crouch" },
  { id: "kneel", label: "Kneel", key: "0", halfH: 0.38, radius: 0.34, eye: 1.1, speedMul: 0.5, canJump: false, camoShape: "crouch" },
  { id: "peek_low", label: "Peek Low", halfH: 0.42, radius: 0.32, eye: 1.15, speedMul: 0.55, canJump: false, camoShape: "lean" },
  { id: "stretch", label: "Stretch", halfH: 0.75, radius: 0.3, eye: 1.9, speedMul: 0.8, canJump: true, camoShape: "wide" },
  { id: "crate_huddle", label: "Crate Huddle", halfH: 0.34, radius: 0.4, eye: 0.9, speedMul: 0.4, canJump: false, camoShape: "crouch" },
  { id: "wall_press", label: "Wall Press", halfH: 0.58, radius: 0.26, eye: 1.5, speedMul: 0.85, canJump: false, camoShape: "lean" },
  { id: "fold_plant", label: "Plant Fold", halfH: 0.52, radius: 0.44, eye: 1.2, speedMul: 0.35, canJump: false, camoShape: "disguise" },
  { id: "fold_bush", label: "Bush Fold", halfH: 0.48, radius: 0.52, eye: 1.05, speedMul: 0.36, canJump: false, camoShape: "disguise" },
  { id: "fold_table", label: "Table Fold", halfH: 0.42, radius: 0.62, eye: 0.9, speedMul: 0.3, canJump: false, camoShape: "disguise" },
  { id: "fold_stall", label: "Stall Fold", halfH: 0.7, radius: 0.7, eye: 1.25, speedMul: 0.28, canJump: false, camoShape: "disguise" },
  { id: "fold_crate", label: "Crate Fold", halfH: 0.48, radius: 0.48, eye: 1.05, speedMul: 0.32, canJump: false, camoShape: "disguise" },
  { id: "fold_pallet", label: "Pallet Fold", halfH: 0.35, radius: 0.58, eye: 0.85, speedMul: 0.32, canJump: false, camoShape: "disguise" },
  { id: "fold_barrel", label: "Barrel Fold", halfH: 0.58, radius: 0.4, eye: 1.3, speedMul: 0.34, canJump: false, camoShape: "disguise" },
  { id: "fold_vent", label: "Vent Fold", halfH: 0.62, radius: 0.45, eye: 1.35, speedMul: 0.3, canJump: false, camoShape: "disguise" },
  { id: "fold_billboard", label: "Billboard Fold", halfH: 0.8, radius: 0.6, eye: 1.55, speedMul: 0.26, canJump: false, camoShape: "disguise" },
  { id: "fold_cabinet", label: "Cabinet Fold", halfH: 0.72, radius: 0.42, eye: 1.55, speedMul: 0.3, canJump: false, camoShape: "disguise" },
  { id: "fold_pillar", label: "Pillar Fold", halfH: 0.75, radius: 0.36, eye: 1.6, speedMul: 0.28, canJump: false, camoShape: "disguise" },
  { id: "fold_stone", label: "Stone Fold", halfH: 0.32, radius: 0.5, eye: 0.75, speedMul: 0.38, canJump: false, camoShape: "disguise" },
  { id: "fold_sack", label: "Sack Fold", halfH: 0.36, radius: 0.44, eye: 0.9, speedMul: 0.34, canJump: false, camoShape: "disguise" },
  { id: "fold_locker", label: "Locker Fold", halfH: 0.8, radius: 0.4, eye: 1.7, speedMul: 0.26, canJump: false, camoShape: "disguise" },
  { id: "fold_sign", label: "Sign Fold", halfH: 0.72, radius: 0.5, eye: 1.55, speedMul: 0.26, canJump: false, camoShape: "disguise" },
  { id: "fold_tire", label: "Tire Fold", halfH: 0.3, radius: 0.5, eye: 0.8, speedMul: 0.34, canJump: false, camoShape: "disguise" },
  { id: "fold_planter", label: "Planter Fold", halfH: 0.52, radius: 0.52, eye: 1.15, speedMul: 0.32, canJump: false, camoShape: "disguise" },
  { id: "fold_bench", label: "Bench Fold", halfH: 0.38, radius: 0.68, eye: 0.9, speedMul: 0.3, canJump: false, camoShape: "disguise" },
];

export type DisguiseOption = { id: PoseId; label: string; kind: DisguiseKind };

export const DISGUISE_OPTIONS: DisguiseOption[] = [
  { id: "fold_plant", label: "Plant", kind: "plant" },
  { id: "fold_bush", label: "Bush", kind: "bush" },
  { id: "fold_table", label: "Table", kind: "table" },
  { id: "fold_stall", label: "Stall", kind: "stall" },
  { id: "fold_crate", label: "Crate", kind: "crate" },
  { id: "fold_pallet", label: "Pallet", kind: "pallet" },
  { id: "fold_barrel", label: "Barrel", kind: "barrel" },
  { id: "fold_vent", label: "Vent", kind: "vent" },
  { id: "fold_billboard", label: "Billboard", kind: "billboard" },
  { id: "fold_cabinet", label: "Cabinet", kind: "cabinet" },
  { id: "fold_pillar", label: "Pillar", kind: "pillar" },
  { id: "fold_stone", label: "Stone", kind: "stone" },
  { id: "fold_sack", label: "Sack", kind: "sack" },
  { id: "fold_locker", label: "Locker", kind: "locker" },
  { id: "fold_sign", label: "Sign", kind: "sign" },
  { id: "fold_tire", label: "Tire", kind: "tire" },
  { id: "fold_planter", label: "Planter", kind: "planter" },
  { id: "fold_bench", label: "Bench", kind: "bench" },
];

const mapOptions = (ids: PoseId[]) => DISGUISE_OPTIONS.filter((d) => ids.includes(d.id));

export const DISGUISES_BY_MAP: Record<string, DisguiseOption[]> = {
  market: mapOptions(["fold_stall", "fold_table", "fold_crate", "fold_barrel", "fold_sack", "fold_sign", "fold_bench", "fold_planter"]),
  warehouse: mapOptions(["fold_pallet", "fold_crate", "fold_barrel", "fold_pillar", "fold_locker", "fold_tire", "fold_sack", "fold_sign"]),
  rooftops: mapOptions(["fold_vent", "fold_billboard", "fold_stone", "fold_pillar", "fold_sign", "fold_tire", "fold_locker", "fold_bench"]),
  garden: mapOptions(["fold_bush", "fold_plant", "fold_stone", "fold_table", "fold_planter", "fold_bench", "fold_sack", "fold_tire"]),
  arcade: mapOptions(["fold_cabinet", "fold_vent", "fold_pillar", "fold_crate", "fold_sign", "fold_locker", "fold_bench", "fold_planter"]),
};

export function getDisguises(mapId?: string | null): DisguiseOption[] {
  return DISGUISES_BY_MAP[mapId ?? ""] ?? DISGUISES_BY_MAP.market;
}

export function getDisguiseKind(id: string): DisguiseKind | null {
  return DISGUISE_OPTIONS.find((d) => d.id === id)?.kind ?? null;
}

export function getPose(id: string): PoseDef {
  return POSES.find((p) => p.id === id) || POSES[0];
}

export function disguiseKindForPose(id: string): DisguiseKind {
  const direct = getDisguiseKind(id);
  if (direct) return direct;
  const shape = getPose(id).camoShape;
  if (shape === "prone") return "stone";
  if (shape === "crouch") return "crate";
  if (shape === "wide") return "table";
  if (shape === "lean" || shape === "tuck") return "pillar";
  return "bush";
}

export type HiderSize = "petite" | "normal" | "plump";
export const SIZE_IDS: HiderSize[] = ["petite", "normal", "plump"];
export const SIZES: { id: HiderSize; label: string; scale: number }[] = [
  { id: "petite", label: "Petite", scale: 0.65 },
  { id: "normal", label: "Normal", scale: 1 },
  { id: "plump", label: "Plump", scale: 1.35 },
];
export function getSizeScale(id?: string): number {
  return SIZES.find((s) => s.id === id)?.scale ?? 1;
}

export type CamoInput = {
  pose: string;
  size: string;
  locked: boolean;
  paintCompleteness: number;
  sampledWorldColor: string | null;
};

export function computeCamoScore({ pose, size, locked, paintCompleteness, sampledWorldColor }: CamoInput): number {
  const shape = getPose(pose).camoShape;
  const shapeBonus = shape === "prone" ? 12 : shape === "disguise" ? 11 : shape === "crouch" ? 9 : shape === "tuck" || shape === "lean" ? 7 : shape === "wide" ? 5 : 0;
  const sizeBonus = size === "petite" ? 5 : size === "plump" ? 4 : 3;
  const paintBonus = Math.max(0, Math.min(100, paintCompleteness)) * 0.34;
  const sampleBonus = sampledWorldColor ? 14 : 0;
  const lockBonus = locked ? 24 : 0;
  return Math.max(0, Math.min(100, Math.round(8 + paintBonus + lockBonus + sampleBonus + shapeBonus + sizeBonus)));
}

export function camoLabel(score: number): string {
  if (score >= 82) return "Prop-perfect";
  if (score >= 62) return "Blended";
  if (score >= 40) return "Noticeable";
  return "Exposed";
}


export const BODY_REGIONS = [
  { id: "head", label: "Head", x: 96, y: 8, w: 64, h: 56 },
  { id: "torso", label: "Torso", x: 84, y: 68, w: 88, h: 84 },
  { id: "arm_l", label: "Left Arm", x: 28, y: 70, w: 52, h: 70 },
  { id: "arm_r", label: "Right Arm", x: 176, y: 70, w: 52, h: 70 },
  { id: "hand_l", label: "Left Hand", x: 20, y: 144, w: 44, h: 36 },
  { id: "hand_r", label: "Right Hand", x: 192, y: 144, w: 44, h: 36 },
  { id: "leg_l", label: "Left Leg", x: 84, y: 156, w: 40, h: 76 },
  { id: "leg_r", label: "Right Leg", x: 132, y: 156, w: 40, h: 76 },
  { id: "foot_l", label: "Left Foot", x: 78, y: 234, w: 46, h: 18 },
  { id: "foot_r", label: "Right Foot", x: 132, y: 234, w: 46, h: 18 },
] as const;

export type BodyRegionId = typeof BODY_REGIONS[number]["id"];

export const PAINT_SIZE_HIGH = 512;
export const PAINT_SIZE_LOW = 256;
export const PAINT_MAX_BYTES = 60 * 1024;

export function createWhiteCanvas(size: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  // draw faint body silhouette guide so players know regions
  ctx.save();
  ctx.strokeStyle = "rgba(148,163,184,0.35)";
  ctx.lineWidth = 2;
  const s = size / 256;
  for (const r of BODY_REGIONS) {
    ctx.strokeRect(r.x * s, r.y * s, r.w * s, r.h * s);
  }
  ctx.restore();
  return c;
}

export type RegionTextures = Record<BodyRegionId, THREE.CanvasTexture>;

export function createRegionTextures(source: HTMLCanvasElement): RegionTextures {
  const textures = {} as RegionTextures;
  for (const r of BODY_REGIONS) {
    const tex = new THREE.CanvasTexture(source);
    tex.offset.set(r.x / 256, 1 - (r.y + r.h) / 256);
    tex.repeat.set(r.w / 256, r.h / 256);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    textures[r.id] = tex;
  }
  return textures;
}

export function canvasFromDataUrl(url: string, size = PAINT_SIZE_HIGH): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      canvas.getContext("2d")?.drawImage(img, 0, 0, size, size);
      resolve(canvas);
    };
    img.onerror = () => reject(new Error("Failed to load paint texture"));
    img.src = url;
  });
}

function dataUrlSize(url: string): number {
  const comma = url.indexOf(",");
  return comma < 0 ? Infinity : Math.floor(((url.length - comma - 1) * 3) / 4);
}

export function exportPaintDataUrl(canvas: HTMLCanvasElement): string {
  const png = canvas.toDataURL("image/png");
  if (dataUrlSize(png) <= PAINT_MAX_BYTES) return png;
  for (const quality of [0.85, 0.75, 0.65, 0.55, 0.45, 0.35]) {
    const webp = canvas.toDataURL("image/webp", quality);
    if (webp.startsWith("data:image/webp") && dataUrlSize(webp) <= PAINT_MAX_BYTES) return webp;
  }
  const small = document.createElement("canvas");
  small.width = PAINT_SIZE_LOW;
  small.height = PAINT_SIZE_LOW;
  small.getContext("2d")?.drawImage(canvas, 0, 0, PAINT_SIZE_LOW, PAINT_SIZE_LOW);
  const smallPng = small.toDataURL("image/png");
  if (dataUrlSize(smallPng) <= PAINT_MAX_BYTES) return smallPng;
  const smallWebp = small.toDataURL("image/webp", 0.5);
  return smallWebp.startsWith("data:image/webp") ? smallWebp : smallPng;
}

export function computeCompleteness(canvas: HTMLCanvasElement): { total: number; regions: Record<string, number>; unpainted: string[] } {
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  const s = width / 256;
  const img = ctx.getImageData(0, 0, width, height).data;
  const regions: Record<string, number> = {};
  let sum = 0;
  const unpainted: string[] = [];
  for (const r of BODY_REGIONS) {
    const x0 = Math.max(0, Math.floor(r.x * s));
    const y0 = Math.max(0, Math.floor(r.y * s));
    const x1 = Math.min(width, Math.ceil((r.x + r.w) * s));
    const y1 = Math.min(height, Math.ceil((r.y + r.h) * s));
    let painted = 0; let count = 0;
    for (let y = y0; y < y1; y += 2) {
      for (let x = x0; x < x1; x += 2) {
        const i = (y * width + x) * 4;
        const rr = img[i], gg = img[i + 1], bb = img[i + 2];
        // "white"/unpainted threshold
        if (!(rr > 245 && gg > 245 && bb > 245)) painted++;
        count++;
      }
    }
    const pct = count ? Math.round((painted / count) * 100) : 0;
    regions[r.id] = pct;
    sum += pct;
    if (pct < 35) unpainted.push(r.label);
  }
  const total = Math.round(sum / BODY_REGIONS.length);
  return { total, regions, unpainted };
}
