import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { CapsuleCollider, RigidBody, type RapierRigidBody, useRapier } from "@react-three/rapier";
import * as THREE from "three";
import { useKeyboardInput } from "../useKeyboardInput";
import { useGameStore, type HiderPose } from "../store";
import { canvasFromDataUrl, computeCamoScore, createRegionTextures, disguiseKindForPose, getPose, getSizeScale, type BodyRegionId, type DisguiseKind, type RegionTextures } from "../paint";
import { ARENA_HALF_SIZE, arenaWallHeight } from "./maps";

export type PlayerPose = {
  x: number; y: number; z: number; yaw: number; pitch: number; mode: string; locked: boolean; paintColor: string; tintColor: string; camoScore: number; pose: string; size: string;
};

export type PaintMaterialProps = { map?: THREE.Texture; color?: string };
export type PaintFor = (region: BodyRegionId) => PaintMaterialProps;
export type PlayerMotion = { moving: boolean; grounded: boolean; speed: number };

const PLAYER_WALL_MARGIN = 1.1;

function jumpRiseForMap(mapId?: string | null): number {
  return Math.min(0.9, Math.max(0.45, arenaWallHeight(mapId) * 0.35));
}

export function HunterModel({ motion }: { motion: React.MutableRefObject<PlayerMotion> }) {
  const g = useRef<THREE.Group>(null);
  const lLeg = useRef<THREE.Mesh>(null);
  const rLeg = useRef<THREE.Mesh>(null);
  const lArm = useRef<THREE.Mesh>(null);
  const rArm = useRef<THREE.Mesh>(null);
  const head = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    const { moving, speed, grounded } = motion.current;
    const sf = THREE.MathUtils.clamp(speed / 4.2, 0.5, 1.8);
    const swing = moving && grounded ? Math.sin(t.current * 9.5 * sf) * (0.45 + sf * 0.1) : 0;
    const idle = Math.sin(t.current * 2) * 0.02;
    if (lLeg.current) lLeg.current.rotation.x = swing;
    if (rLeg.current) rLeg.current.rotation.x = -swing;
    if (lArm.current) lArm.current.rotation.x = -swing * 0.8;
    if (rArm.current) rArm.current.rotation.x = swing * 0.8;
    if (head.current) head.current.rotation.y = Math.sin(t.current * 1.1) * 0.08;
    if (g.current) g.current.position.y = idle * 0.2;
  });
  return (
    <group ref={g}>
      <mesh castShadow position={[0, 0.84, 0]}>
        <boxGeometry args={[0.62, 0.68, 0.38]} />
        <meshStandardMaterial color="#b91c1c" metalness={0.28} roughness={0.42} />
      </mesh>
      <mesh castShadow position={[0, 0.88, 0.2]}>
        <boxGeometry args={[0.5, 0.46, 0.08]} />
        <meshStandardMaterial color="#1f2937" metalness={0.35} roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.02, 0.25]}>
        <boxGeometry args={[0.4, 0.07, 0.03]} />
        <meshStandardMaterial color="#ffc400" emissive="#ffc400" emissiveIntensity={0.25} />
      </mesh>
      <mesh castShadow position={[-0.38, 1.12, 0]}>
        <sphereGeometry args={[0.16, 12, 10]} />
        <meshStandardMaterial color="#dc2626" metalness={0.25} roughness={0.45} />
      </mesh>
      <mesh castShadow position={[0.38, 1.12, 0]}>
        <sphereGeometry args={[0.16, 12, 10]} />
        <meshStandardMaterial color="#dc2626" metalness={0.25} roughness={0.45} />
      </mesh>
      <group ref={head} position={[0, 1.4, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[0.22, 16, 14]} />
          <meshStandardMaterial color="#7f1d1d" metalness={0.3} roughness={0.4} />
        </mesh>
        <mesh castShadow position={[0, -0.04, 0.14]}>
          <boxGeometry args={[0.3, 0.12, 0.12]} />
          <meshStandardMaterial color="#111827" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, -0.04, 0.21]}>
          <boxGeometry args={[0.25, 0.07, 0.03]} />
          <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={0.6} />
        </mesh>
        <mesh castShadow position={[0, 0.16, 0]}>
          <boxGeometry args={[0.34, 0.06, 0.3]} />
          <meshStandardMaterial color="#ffc400" />
        </mesh>
      </group>
      <mesh castShadow position={[0, 0.92, -0.26]}>
        <boxGeometry args={[0.34, 0.42, 0.16]} />
        <meshStandardMaterial color="#374151" metalness={0.2} roughness={0.6} />
      </mesh>
      <mesh ref={lLeg} castShadow position={[-0.15, 0.34, 0]}>
        <boxGeometry args={[0.18, 0.5, 0.2]} />
        <meshStandardMaterial color="#1f2937" roughness={0.7} />
      </mesh>
      <mesh ref={rLeg} castShadow position={[0.15, 0.34, 0]}>
        <boxGeometry args={[0.18, 0.5, 0.2]} />
        <meshStandardMaterial color="#1f2937" roughness={0.7} />
      </mesh>
      <mesh castShadow position={[-0.15, 0.2, 0.11]}><boxGeometry args={[0.19, 0.12, 0.05]} /><meshStandardMaterial color="#ffc400" /></mesh>
      <mesh castShadow position={[0.15, 0.2, 0.11]}><boxGeometry args={[0.19, 0.12, 0.05]} /><meshStandardMaterial color="#ffc400" /></mesh>
      <mesh castShadow position={[-0.15, 0.06, -0.04]}><boxGeometry args={[0.2, 0.12, 0.3]} /><meshStandardMaterial color="#0f172a" /></mesh>
      <mesh castShadow position={[0.15, 0.06, -0.04]}><boxGeometry args={[0.2, 0.12, 0.3]} /><meshStandardMaterial color="#0f172a" /></mesh>
      <mesh ref={lArm} castShadow position={[-0.42, 0.86, 0]}>
        <boxGeometry args={[0.14, 0.46, 0.16]} />
        <meshStandardMaterial color="#991b1b" roughness={0.6} />
      </mesh>
      <mesh ref={rArm} castShadow position={[0.42, 0.86, 0]}>
        <boxGeometry args={[0.14, 0.46, 0.16]} />
        <meshStandardMaterial color="#991b1b" roughness={0.6} />
      </mesh>
      <mesh castShadow position={[-0.42, 0.6, 0]}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial color="#111827" /></mesh>
      <mesh castShadow position={[0.42, 0.6, 0]}><sphereGeometry args={[0.09, 10, 8]} /><meshStandardMaterial color="#111827" /></mesh>
      <group position={[0.42, 0.76, -0.26]}>
        <HunterGun scale={0.8} />
      </group>
    </group>
  );
}

export function HunterGun({ scale = 1 }: { scale?: number }) {
  return (
    <group scale={scale}>
      <mesh castShadow position={[0, 0, -0.18]}>
        <boxGeometry args={[0.12, 0.14, 0.55]} />
        <meshStandardMaterial color="#111827" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh castShadow position={[0, 0.02, -0.53]}>
        <boxGeometry args={[0.06, 0.06, 0.26]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.22} />
      </mesh>
      <mesh castShadow position={[0, -0.14, 0.02]}>
        <boxGeometry args={[0.09, 0.2, 0.13]} />
        <meshStandardMaterial color="#1f2937" metalness={0.3} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.1, -0.2]}>
        <boxGeometry args={[0.035, 0.045, 0.16]} />
        <meshStandardMaterial color="#67e8f9" emissive="#22d3ee" emissiveIntensity={0.6} />
      </mesh>
    </group>
  );
}

export function ChameleonHumanoid({ paintFor, motion }: { paintFor: PaintFor; motion: React.MutableRefObject<PlayerMotion> }) {
  const g = useRef<THREE.Group>(null);
  const lLeg = useRef<THREE.Mesh>(null);
  const rLeg = useRef<THREE.Mesh>(null);
  const lArm = useRef<THREE.Mesh>(null);
  const rArm = useRef<THREE.Mesh>(null);
  const tail = useRef<THREE.Mesh>(null);
  const eyes = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    const { moving, speed, grounded } = motion.current;
    const sf = THREE.MathUtils.clamp(speed / 4.0, 0.5, 1.8);
    const swing = moving && grounded ? Math.sin(t.current * 9 * sf) * 0.42 : 0;
    const idle = Math.sin(t.current * 2.2) * 0.03;
    if (lLeg.current) lLeg.current.rotation.x = swing;
    if (rLeg.current) rLeg.current.rotation.x = -swing;
    if (lArm.current) lArm.current.rotation.x = -swing * 0.8;
    if (rArm.current) rArm.current.rotation.x = swing * 0.8;
    if (tail.current) tail.current.rotation.z = Math.sin(t.current * 3) * 0.25 + 0.5;
    if (eyes.current) eyes.current.rotation.y = Math.sin(t.current * 0.9) * 0.18;
    if (g.current) g.current.position.y = idle * 0.25;
  });
  return (
    <group ref={g}>
      <mesh castShadow position={[0, 0.82, 0]}>
        <sphereGeometry args={[0.3, 16, 14]} />
        <meshStandardMaterial {...paintFor("torso")} roughness={0.58} />
      </mesh>
      <mesh castShadow position={[0, 0.66, 0.22]}>
        <sphereGeometry args={[0.19, 12, 10]} />
        <meshStandardMaterial {...paintFor("torso")} roughness={0.72} />
      </mesh>
      <mesh castShadow position={[0, 1.2, 0.02]}>
        <sphereGeometry args={[0.22, 18, 16]} />
        <meshStandardMaterial {...paintFor("head")} roughness={0.52} />
      </mesh>
      <group ref={eyes} position={[0, 1.23, 0.18]}>
        <mesh castShadow position={[-0.09, 0, 0]}><sphereGeometry args={[0.065, 12, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
        <mesh castShadow position={[0.09, 0, 0]}><sphereGeometry args={[0.065, 12, 12]} /><meshStandardMaterial color="#ffffff" /></mesh>
        <mesh position={[-0.095, 0, 0.055]}><sphereGeometry args={[0.028, 10, 10]} /><meshStandardMaterial color="#0f172a" /></mesh>
        <mesh position={[0.095, 0, 0.055]}><sphereGeometry args={[0.028, 10, 10]} /><meshStandardMaterial color="#0f172a" /></mesh>
      </group>
      <mesh castShadow position={[0, 1.42, -0.02]} rotation={[0, 0, -0.2]}>
        <coneGeometry args={[0.07, 0.18, 6]} />
        <meshStandardMaterial {...paintFor("head")} roughness={0.6} />
      </mesh>
      <mesh castShadow position={[0, 1.12, 0.2]} rotation={[0.3, 0, 0]}>
        <boxGeometry args={[0.14, 0.02, 0.02]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh ref={lLeg} castShadow position={[-0.14, 0.34, 0]}>
        <boxGeometry args={[0.16, 0.46, 0.18]} />
        <meshStandardMaterial {...paintFor("leg_l")} roughness={0.7} />
      </mesh>
      <mesh ref={rLeg} castShadow position={[0.14, 0.34, 0]}>
        <boxGeometry args={[0.16, 0.46, 0.18]} />
        <meshStandardMaterial {...paintFor("leg_r")} roughness={0.7} />
      </mesh>
      <mesh castShadow position={[-0.14, 0.08, -0.05]}><boxGeometry args={[0.18, 0.1, 0.27]} /><meshStandardMaterial {...paintFor("foot_l")} roughness={0.75} /></mesh>
      <mesh castShadow position={[0.14, 0.08, -0.05]}><boxGeometry args={[0.18, 0.1, 0.27]} /><meshStandardMaterial {...paintFor("foot_r")} roughness={0.75} /></mesh>
      <mesh ref={lArm} castShadow position={[-0.36, 0.82, 0]}>
        <boxGeometry args={[0.12, 0.42, 0.14]} />
        <meshStandardMaterial {...paintFor("arm_l")} roughness={0.6} />
      </mesh>
      <mesh ref={rArm} castShadow position={[0.36, 0.82, 0]}>
        <boxGeometry args={[0.12, 0.42, 0.14]} />
        <meshStandardMaterial {...paintFor("arm_r")} roughness={0.6} />
      </mesh>
      <mesh castShadow position={[-0.36, 0.56, 0]}><sphereGeometry args={[0.085, 10, 8]} /><meshStandardMaterial {...paintFor("hand_l")} roughness={0.65} /></mesh>
      <mesh castShadow position={[0.36, 0.56, 0]}><sphereGeometry args={[0.085, 10, 8]} /><meshStandardMaterial {...paintFor("hand_r")} roughness={0.65} /></mesh>
      <mesh ref={tail} castShadow position={[0, 0.58, -0.26]}>
        <torusGeometry args={[0.16, 0.045, 8, 18, Math.PI * 1.35]} />
        <meshStandardMaterial {...paintFor("torso")} roughness={0.6} />
      </mesh>
    </group>
  );
}

export function FoldedDisguise({ kind, paintColor, paintFor, locked, camoScore = 0 }: { kind: DisguiseKind; paintColor: string; paintFor?: PaintFor; locked: boolean; camoScore?: number }) {
  const g = useRef<THREE.Group>(null);
  const t = useRef(Math.random() * 10);
  useFrame((_, dt) => {
    t.current += dt;
    if (!g.current) return;
    const sway = locked ? Math.sin(t.current * 1.6) * 0.006 : Math.sin(t.current * 2) * 0.015;
    g.current.rotation.z = sway;
    g.current.scale.set(1 + sway, 1, 1 + sway);
  });
  const emissive = locked ? paintColor : "#000000";
  const emissiveIntensity = locked ? 0.1 : 0;
  const surf = (region: BodyRegionId, fallback?: string) => {
    const base = paintFor ? paintFor(region) : { color: fallback ?? paintColor };
    return { ...base, emissive, emissiveIntensity, roughness: 0.82 };
  };
  const core = (
    <>
      <mesh castShadow position={[0, 0.38, 0]} scale={[1.05, 0.55, 0.9]}>
        <sphereGeometry args={[0.45, 16, 12]} />
        <meshStandardMaterial {...surf("torso")} />
      </mesh>
      <mesh castShadow position={[0.16, 0.68, 0.04]}>
        <sphereGeometry args={[0.19, 12, 10]} />
        <meshStandardMaterial {...surf("head")} />
      </mesh>
      <mesh castShadow position={[-0.3, 0.28, 0.02]} rotation={[0.2, 0, 0.9]}>
        <cylinderGeometry args={[0.08, 0.1, 0.5, 8]} />
        <meshStandardMaterial {...surf("arm_l")} />
      </mesh>
      <mesh castShadow position={[0.34, 0.28, -0.02]} rotation={[0.2, 0, -0.9]}>
        <cylinderGeometry args={[0.08, 0.1, 0.5, 8]} />
        <meshStandardMaterial {...surf("arm_r")} />
      </mesh>
    </>
  );
  const tableLegs: [number, number][] = [[-0.62, -0.5], [0.62, -0.5], [-0.62, 0.5], [0.62, 0.5]];
  let prop: React.ReactNode;
  if (kind === "bush") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.16, 0.22, 0.58, 8]} />
          <meshStandardMaterial {...surf("torso", "#5b3a16")} />
        </mesh>
        {[[-0.34, 0.7, 0], [0.32, 0.68, 0.08], [0, 0.86, -0.16], [-0.12, 0.96, 0.18], [0.2, 0.9, -0.1]].map((p, i) => (
          <mesh key={i} castShadow position={p as [number, number, number]} scale={i % 2 ? [1, 0.85, 1] : [0.9, 1, 0.9]}>
            <dodecahedronGeometry args={[0.3, 1]} />
            <meshStandardMaterial color={paintColor} roughness={0.95} />
          </mesh>
        ))}
      </group>
    );
  } else if (kind === "stall") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 1.02, 0]} rotation={[0, Math.PI / 4, 0]}>
          <cylinderGeometry args={[0.92, 0.92, 0.1, 4]} />
          <meshStandardMaterial color={paintColor} roughness={0.86} />
        </mesh>
        {tableLegs.map(([x, z], i) => (
          <mesh key={i} castShadow position={[x * 0.85, 0.5, z * 0.85]}>
            <cylinderGeometry args={[0.07, 0.08, 1, 8]} />
            <meshStandardMaterial {...surf("leg_l")} />
          </mesh>
        ))}
        <mesh castShadow position={[0, 0.42, 0]} scale={[1.05, 0.75, 0.9]}>
          <sphereGeometry args={[0.46, 14, 10]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
      </group>
    );
  } else if (kind === "pallet") {
    prop = (
      <group>
        {core}
        {[0.2, 0.42].map((y) => [-0.26, 0.26].map((z) => (
          <mesh key={`${y}-${z}`} castShadow position={[0, y, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.075, 0.075, 1.05, 6]} />
            <meshStandardMaterial {...surf("torso", "#7a4b1f")} />
          </mesh>
        )))}
        <mesh castShadow position={[0.1, 0.62, 0]} scale={[1, 0.7, 1]}>
          <dodecahedronGeometry args={[0.44, 1]} />
          <meshStandardMaterial {...surf("head")} />
        </mesh>
      </group>
    );
  } else if (kind === "billboard") {
    prop = (
      <group>
        {core}
        {[-0.32, 0.32].map((x) => (
          <mesh key={x} castShadow position={[x, 0.6, 0]}>
            <cylinderGeometry args={[0.07, 0.08, 1.2, 8]} />
            <meshStandardMaterial {...surf("leg_r", "#64748b")} />
          </mesh>
        ))}
        <mesh castShadow position={[0, 1.18, 0]} scale={[1.3, 0.78, 0.12]}>
          <sphereGeometry args={[0.78, 14, 10]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
        <mesh position={[0, 1.18, 0.12]} scale={[1.22, 0.7, 1]}>
          <torusGeometry args={[0.62, 0.035, 6, 20]} />
          <meshStandardMaterial color={paintColor} emissive={emissive} emissiveIntensity={emissiveIntensity} />
        </mesh>
      </group>
    );
  } else if (kind === "plant") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.26, 0]}>
          <cylinderGeometry args={[0.44, 0.34, 0.52, 10]} />
          <meshStandardMaterial {...surf("torso", "#7a4b1f")} />
        </mesh>
        {[[-0.3, 0.95, 0], [0.28, 0.9, 0.08], [0, 1.08, -0.12], [-0.14, 1.18, 0.16], [0.2, 1.2, -0.1]].map((p, i) => (
          <mesh key={i} castShadow position={p as [number, number, number]} rotation={[0.35, i * 1.1, 0.45]}>
            <coneGeometry args={[0.22, 0.72, 7]} />
            <meshStandardMaterial color={paintColor} roughness={0.9} />
          </mesh>
        ))}
      </group>
    );
  } else if (kind === "table") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.62, 0]} rotation={[0, Math.PI / 4, 0]}>
          <cylinderGeometry args={[0.95, 0.95, 0.12, 4]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
        {tableLegs.map(([x, z], i) => (
          <mesh key={i} castShadow position={[x, 0.3, z]}>
            <cylinderGeometry args={[0.08, 0.1, 0.58, 8]} />
            <meshStandardMaterial {...surf("leg_l")} />
          </mesh>
        ))}
      </group>
    );
  } else if (kind === "crate") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.5, 0]} scale={[1, 0.72, 1]}>
          <dodecahedronGeometry args={[0.58, 1]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
        <mesh castShadow position={[0.18, 0.94, 0.04]} scale={[0.82, 0.75, 0.82]}>
          <dodecahedronGeometry args={[0.42, 1]} />
          <meshStandardMaterial {...surf("head")} />
        </mesh>
        <mesh position={[0, 0.5, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.56, 0.045, 6, 16]} />
          <meshStandardMaterial color={paintColor} />
        </mesh>
      </group>
    );
  } else if (kind === "barrel") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.58, 0]}>
          <cylinderGeometry args={[0.5, 0.5, 1.1, 14]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
        {[0.24, 0.9].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.51, 0.045, 6, 14]} />
            <meshStandardMaterial color="#6b4a21" metalness={0.2} />
          </mesh>
        ))}
      </group>
    );
  } else if (kind === "vent") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.7, 0]}>
          <cylinderGeometry args={[0.66, 0.66, 0.22, 16]} />
          <meshStandardMaterial {...surf("torso", "#94a3b8")} />
        </mesh>
        <mesh position={[0, 0.7, 0.13]}>
          <torusGeometry args={[0.55, 0.05, 8, 18]} />
          <meshStandardMaterial color={paintColor} emissive={emissive} emissiveIntensity={emissiveIntensity} />
        </mesh>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} position={[0, 0.7, 0.16]} rotation={[0, 0, (i * Math.PI) / 2]}>
            <cylinderGeometry args={[0.05, 0.12, 0.9, 6]} />
            <meshStandardMaterial color="#64748b" />
          </mesh>
        ))}
      </group>
    );
  } else if (kind === "cabinet") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.78, 0]}>
          <cylinderGeometry args={[0.55, 0.62, 1.45, 6]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
        <mesh position={[0, 0.98, 0.32]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.4, 0.4, 0.06, 14]} />
          <meshStandardMaterial color="#111827" emissive={paintColor} emissiveIntensity={0.35} />
        </mesh>
        <mesh position={[0, 0.5, 0.34]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.28, 0.05, 6, 14]} />
          <meshStandardMaterial color={paintColor} />
        </mesh>
      </group>
    );
  } else if (kind === "pillar") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.36, 0.42, 1.5, 12]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
        {[0.18, 1.42].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.4, 0.06, 6, 16]} />
            <meshStandardMaterial color={paintColor} />
          </mesh>
        ))}
      </group>
    );
  } else if (kind === "sack") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.42, 0]} scale={[1, 0.88, 0.92]}>
          <sphereGeometry args={[0.54, 14, 10]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
        <mesh castShadow position={[0.02, 0.86, 0]} rotation={[0.2, 0, -0.18]}>
          <coneGeometry args={[0.22, 0.38, 8]} />
          <meshStandardMaterial {...surf("head")} />
        </mesh>
        <mesh position={[0, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.2, 0.04, 6, 12]} />
          <meshStandardMaterial color={paintColor} />
        </mesh>
      </group>
    );
  } else if (kind === "locker") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.52, 0.58, 1.72, 6]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
        <mesh position={[0, 1.06, 0.34]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 0.06, 12]} />
          <meshStandardMaterial color="#111827" emissive={emissive} emissiveIntensity={emissiveIntensity} />
        </mesh>
        <mesh position={[0, 0.55, 0.34]}>
          <torusGeometry args={[0.24, 0.035, 6, 12]} />
          <meshStandardMaterial color={paintColor} />
        </mesh>
        {[0.28, 0.38, 0.48].map((y) => (
          <mesh key={y} position={[0, y, 0.36]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.04, 8]} />
            <meshStandardMaterial color="#334155" />
          </mesh>
        ))}
      </group>
    );
  } else if (kind === "sign") {
    prop = (
      <group>
        {core}
        {[-0.34, 0.34].map((x) => (
          <mesh key={x} castShadow position={[x, 0.52, 0]}>
            <cylinderGeometry args={[0.07, 0.08, 1.04, 8]} />
            <meshStandardMaterial {...surf("leg_l", "#64748b")} />
          </mesh>
        ))}
        <mesh castShadow position={[0, 1.16, 0]} scale={[1.2, 0.62, 0.1]}>
          <sphereGeometry args={[0.72, 14, 10]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
        <mesh position={[0, 1.16, 0.1]} scale={[1.08, 0.5, 1]}>
          <torusGeometry args={[0.56, 0.04, 6, 20]} />
          <meshStandardMaterial color={paintColor} emissive={emissive} emissiveIntensity={emissiveIntensity} />
        </mesh>
      </group>
    );
  } else if (kind === "tire") {
    prop = (
      <group>
        {core}
        {[0.22, 0.52].map((y) => (
          <mesh key={y} castShadow position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.5, 0.19, 10, 18]} />
            <meshStandardMaterial {...surf("torso", "#1f2937")} roughness={0.95} />
          </mesh>
        ))}
        <mesh position={[0, 0.37, 0]}>
          <cylinderGeometry args={[0.34, 0.34, 0.38, 14]} />
          <meshStandardMaterial color="#0f172a" />
        </mesh>
      </group>
    );
  } else if (kind === "planter") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.34, 0]}>
          <cylinderGeometry args={[0.42, 0.3, 0.68, 10]} />
          <meshStandardMaterial {...surf("torso", "#7c4a21")} />
        </mesh>
        <mesh position={[0, 0.7, 0]}>
          <cylinderGeometry args={[0.4, 0.4, 0.06, 10]} />
          <meshStandardMaterial color="#3f2d18" />
        </mesh>
        {[[-0.24, 0.95, 0], [0.26, 0.92, 0.08], [0, 1.12, -0.12], [-0.12, 1.18, 0.14]].map((p, i) => (
          <mesh key={i} castShadow position={p as [number, number, number]} rotation={[0.3, i * 0.9, 0.4]}>
            <coneGeometry args={[0.2, 0.62, 7]} />
            <meshStandardMaterial color={paintColor} roughness={0.9} />
          </mesh>
        ))}
      </group>
    );
  } else if (kind === "bench") {
    prop = (
      <group>
        {core}
        <mesh castShadow position={[0, 0.48, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1.15, 1, 1]}>
          <cylinderGeometry args={[0.28, 0.28, 1.6, 10]} />
          <meshStandardMaterial {...surf("torso")} />
        </mesh>
        <mesh castShadow position={[0, 0.92, -0.24]} rotation={[0, 0, Math.PI / 2]} scale={[0.72, 1, 1]}>
          <cylinderGeometry args={[0.24, 0.24, 1.6, 10]} />
          <meshStandardMaterial {...surf("head")} />
        </mesh>
        {[-0.58, 0.58].map((x) => (
          <mesh key={x} castShadow position={[x, 0.24, 0]}>
            <cylinderGeometry args={[0.08, 0.1, 0.48, 8]} />
            <meshStandardMaterial {...surf("leg_l", "#4b5563")} />
          </mesh>
        ))}
      </group>
    );
  } else {
    prop = (
      <group>
        {core}
        {[[-0.32, 0.3, 0], [0.28, 0.32, -0.1], [0, 0.46, 0.16], [-0.08, 0.6, -0.16]].map((p, i) => (
          <mesh key={i} castShadow position={p as [number, number, number]} scale={i === 2 ? [0.9, 0.75, 1.1] : [1, 0.85, 0.95]}>
            <dodecahedronGeometry args={[0.34, 0]} />
            <meshStandardMaterial {...surf(i % 2 ? "head" : "torso")} roughness={0.95} />
          </mesh>
        ))}
      </group>
    );
  }
  return (
    <group ref={g}>
      {prop}
      {locked && <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.43, 0.62, 24]} /><meshBasicMaterial color={paintColor} transparent opacity={Math.max(0.04, 0.22 - camoScore / 620)} /></mesh>}
    </group>
  );
}

export function CamouflageForm({ pose, paintColor, paintFor, locked, camoScore = 0 }: { pose: HiderPose; paintColor: string; paintFor: PaintFor; locked: boolean; camoScore?: number }) {
  return <FoldedDisguise kind={disguiseKindForPose(pose)} paintColor={paintColor} paintFor={paintFor} locked={locked} camoScore={camoScore} />;
}

function dimsFor(pose: HiderPose, seeker: boolean) {
  if (seeker) {
    const p = getPose("stand");
    return { halfH: p.halfH, radius: p.radius, eye: p.eye, speedMul: 1, canJump: true, camoShape: p.camoShape };
  }
  const p = getPose(pose);
  return { halfH: p.halfH, radius: p.radius, eye: p.eye, speedMul: p.speedMul, canJump: p.canJump, camoShape: p.camoShape };
}

export function PlayerRig({
  yawRef,
  pitchRef,
  canMove = true,
  allowJump = true,
  spawn = [0, 3, 20],
  visibleInFirst = false,
  onPose,
  isSeeker = false,
  mapId,
}: {
  yawRef: React.MutableRefObject<number>;
  pitchRef: React.MutableRefObject<number>;
  canMove?: boolean;
  allowJump?: boolean;
  spawn?: [number, number, number];
  visibleInFirst?: boolean;
  onPose?: (pose: PlayerPose) => void;
  isSeeker?: boolean;
  mapId?: string;
}) {
  const body = useRef<RapierRigidBody>(null);
  const visual = useRef<THREE.Group>(null);
  const keys = useKeyboardInput();
  const keysRef = useRef(keys);
  keysRef.current = keys;
  const { world, rapier } = useRapier();
  const { camera } = useThree();
  const mode = useGameStore((s) => s.cameraMode);
  const lockedProp = useGameStore((s) => s.locked);
  const fov = useGameStore((s) => s.fov);
  const headBobEnabled = useGameStore((s) => s.headBob);
  const paintColor = useGameStore((s) => s.paintColor);
  const sampledWorldColor = useGameStore((s) => s.sampledWorldColor);
  const paintCompleteness = useGameStore((s) => s.paintCompleteness);
  const hiderSize = useGameStore((s) => s.hiderSize);
  const paintTextureDataUrl = useGameStore((s) => s.paintTextureDataUrl);
  const poseSel = useGameStore((s) => s.pose);
  const [paintCanvas, setPaintCanvas] = useState<HTMLCanvasElement | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!paintTextureDataUrl) {
      setPaintCanvas(null);
      return;
    }
    canvasFromDataUrl(paintTextureDataUrl).then((canvas) => {
      if (!cancelled) setPaintCanvas(canvas);
    }).catch(() => {
      if (!cancelled) setPaintCanvas(null);
    });
    return () => { cancelled = true; };
  }, [paintTextureDataUrl]);
  const regionTextures = useMemo<RegionTextures | null>(() => paintCanvas ? createRegionTextures(paintCanvas) : null, [paintCanvas]);
  useEffect(() => () => {
    if (regionTextures) Object.values(regionTextures).forEach((tex) => tex.dispose());
  }, [regionTextures]);
  const tintColor = sampledWorldColor || paintColor;
  const camoScore = computeCamoScore({ pose: poseSel, size: hiderSize, locked: lockedProp, paintCompleteness, sampledWorldColor });
  const paintFor: PaintFor = (region) => regionTextures ? { map: regionTextures[region], color: tintColor } : { color: tintColor };
  const bobTime = useRef(0);
  const jumpStartY = useRef<number | null>(null);
  const poseAcc = useRef(0);
  const smoothEye = useRef(1.6);
  const smoothFootOffset = useRef(0.95);
  const smoothVel = useRef({ x: 0, z: 0 });
  const smoothFov = useRef(fov);
  const viewGun = useRef<THREE.Group>(null);
  const anim = useRef<PlayerMotion>({ moving: false, grounded: false, speed: 0 });


  useEffect(() => { smoothFov.current = fov; }, [fov]);

  useFrame((_, dt) => {
    const rb = body.current;
    if (!rb) return;
    const k = keysRef.current;
    const pos = rb.translation();
    const vel = rb.linvel();
    if (visual.current) visual.current.rotation.y = yawRef.current;
    const rawPose: HiderPose = isSeeker ? "stand" : poseSel;
    let effPose: HiderPose = rawPose;
    if (!isSeeker && rawPose === "stand" && k.crouch) effPose = "crouch_ball";
    if (!isSeeker && rawPose === "stand" && k.prone) effPose = "flat_floor";
    const dims = dimsFor(effPose, isSeeker);
    const footOffset = dims.halfH + dims.radius;
    const eyeLerp = 1 - Math.pow(0.0012, dt);
    smoothEye.current = THREE.MathUtils.lerp(smoothEye.current, dims.eye, eyeLerp);
    smoothFootOffset.current = THREE.MathUtils.lerp(smoothFootOffset.current, footOffset, eyeLerp);
    const eye = smoothEye.current;
    const baseY = pos.y - smoothFootOffset.current;

    if (mode === "spectator") {
      rb.setLinvel({ x: 0, y: vel.y, z: 0 }, true);
      anim.current = { moving: false, grounded: true, speed: 0 };
      onPose?.({ x: pos.x, y: pos.y, z: pos.z, yaw: yawRef.current, pitch: pitchRef.current, mode, locked: lockedProp, paintColor, tintColor, camoScore, pose: effPose, size: hiderSize });
      return;
    }

    const movable = canMove && !lockedProp;
    let targetVx = 0;
    let targetVz = 0;
    let sprinting = false;
    if (movable) {
      const forward = new THREE.Vector3(-Math.sin(yawRef.current), 0, -Math.cos(yawRef.current));
      const right = new THREE.Vector3(Math.cos(yawRef.current), 0, -Math.sin(yawRef.current));
      const dir = new THREE.Vector3();
      if (k.forward) dir.add(forward);
      if (k.backward) dir.sub(forward);
      if (k.left) dir.sub(right);
      if (k.right) dir.add(right);
      if (dir.lengthSq() > 0) dir.normalize();
      const canSprint = isSeeker ? !k.crouch : (effPose === "stand" && !k.crouch);
      sprinting = !!k.sprint && canSprint && dir.lengthSq() > 0;
      const baseSpeed = sprinting ? 7.4 : 4.3;
      const poseMul = isSeeker ? (k.crouch ? 0.56 : 1) : dims.speedMul;
      const slowMul = useGameStore.getState().gunSlowRemaining > 0 ? 0.55 : 1;
      const speed = baseSpeed * poseMul * slowMul;
      targetVx = dir.x * speed;
      targetVz = dir.z * speed;
    }

    const hasInput = movable && (Math.abs(targetVx) + Math.abs(targetVz) > 0.01);
    // ground check tuned per pose
    const rayOriginY = pos.y - footOffset + 0.12;
    const ray = new rapier.Ray({ x: pos.x, y: rayOriginY, z: pos.z }, { x: 0, y: -1, z: 0 });
    const hit = world.castRay(ray, 0.35, true);
    const grounded = !!hit && hit.timeOfImpact < 0.22;
    if (grounded) jumpStartY.current = null;

    const accel = hasInput ? (grounded ? 18 : 7) : (grounded ? 22 : 2.5);
    const velLerp = 1 - Math.exp(-accel * dt);
    smoothVel.current.x = THREE.MathUtils.lerp(smoothVel.current.x, targetVx, velLerp);
    smoothVel.current.z = THREE.MathUtils.lerp(smoothVel.current.z, targetVz, velLerp);
    if (!hasInput && Math.abs(smoothVel.current.x) < 0.03) smoothVel.current.x = 0;
    if (!hasInput && Math.abs(smoothVel.current.z) < 0.03) smoothVel.current.z = 0;
    const vx = smoothVel.current.x;
    const vz = smoothVel.current.z;
    rb.setLinvel({ x: vx, y: vel.y, z: vz }, true);

    const arenaLimit = ARENA_HALF_SIZE - PLAYER_WALL_MARGIN;
    const boundedX = THREE.MathUtils.clamp(pos.x, -arenaLimit, arenaLimit);
    const boundedZ = THREE.MathUtils.clamp(pos.z, -arenaLimit, arenaLimit);
    if (boundedX !== pos.x || boundedZ !== pos.z) {
      smoothVel.current.x = 0;
      smoothVel.current.z = 0;
      rb.setTranslation({ x: boundedX, y: pos.y, z: boundedZ }, true);
      rb.setLinvel({ x: 0, y: vel.y, z: 0 }, true);
    }

    const jumpRise = jumpRiseForMap(mapId);
    const jumpSpeed = Math.sqrt(2 * 9.81 * jumpRise);
    const insideArena = Math.abs(boundedX) < arenaLimit && Math.abs(boundedZ) < arenaLimit;
    if (k.jump && grounded && insideArena && movable && allowJump && (isSeeker || dims.canJump)) {
      jumpStartY.current = pos.y;
      rb.setLinvel({ x: vx, y: jumpSpeed, z: vz }, true);
    } else if (jumpStartY.current !== null) {
      const ceiling = jumpStartY.current + jumpRise;
      if (pos.y >= ceiling) {
        rb.setTranslation({ x: boundedX, y: ceiling, z: boundedZ }, true);
        rb.setLinvel({ x: vx, y: 0, z: vz }, true);
        jumpStartY.current = null;
      } else if (vel.y > 0) {
        const maxUp = Math.sqrt(2 * 9.81 * (ceiling - pos.y));
        if (vel.y > maxUp) rb.setLinvel({ x: vx, y: maxUp, z: vz }, true);
      }
    }

    const speedNow = Math.sqrt(vx * vx + vz * vz);
    const moving = speedNow > 0.12 && grounded;
    anim.current = { moving, grounded, speed: speedNow };
    bobTime.current += dt * (moving && mode === "first" && headBobEnabled ? 10.5 : 0);
    const bob = moving && mode === "first" && headBobEnabled ? Math.sin(bobTime.current) * 0.028 : 0;
    if (viewGun.current) {
      viewGun.current.position.y = 1.02 + bob * 1.8;
      viewGun.current.rotation.x = -pitchRef.current * 0.55 + bob * 0.5;
      viewGun.current.rotation.z = bob * 0.8;
    }

    const cam = camera as THREE.PerspectiveCamera;

    if ("fov" in cam) {
      const desiredFov = fov + (sprinting && moving ? 5 : 0);
      smoothFov.current = THREE.MathUtils.lerp(smoothFov.current, desiredFov, 1 - Math.pow(0.0015, dt));
      cam.fov = smoothFov.current;
      cam.updateProjectionMatrix();
    }

    if (mode === "first") {
      camera.position.set(pos.x, baseY + eye + bob, pos.z);
      const lookDir = new THREE.Vector3(
        -Math.sin(yawRef.current) * Math.cos(pitchRef.current),
        Math.sin(pitchRef.current),
        -Math.cos(yawRef.current) * Math.cos(pitchRef.current),
      );
      camera.lookAt(camera.position.clone().add(lookDir));
    } else {
      const target = new THREE.Vector3(pos.x, baseY + Math.max(0.6, eye + 0.2), pos.z);
      const proneish = dims.camoShape === "prone";
      const dist = proneish ? 5.0 : 7.5;
      const dirCam = new THREE.Vector3(
        Math.sin(yawRef.current) * Math.cos(pitchRef.current),
        -Math.sin(pitchRef.current),
        Math.cos(yawRef.current) * Math.cos(pitchRef.current),
      ).normalize();
      let desired = target.clone().add(dirCam.multiplyScalar(dist));
      desired.y = Math.max(0.8, desired.y + 1.0);
      const toDesired = desired.clone().sub(target);
      const len = toDesired.length();
      if (len > 0.001) {
        toDesired.normalize();
        const ray2 = new rapier.Ray(
          { x: target.x, y: target.y, z: target.z },
          { x: toDesired.x, y: toDesired.y, z: toDesired.z },
        );
        const hit2 = world.castRay(ray2, len, true);
        if (hit2) {
          desired = target.clone().add(toDesired.multiplyScalar(Math.max(2.2, hit2.timeOfImpact - 0.22)));
        }
      }
      const camLerp = 1 - Math.pow(0.00045, dt);
      camera.position.lerp(desired, camLerp);
      camera.lookAt(target);
    }

    poseAcc.current += dt;
    if (onPose && poseAcc.current >= 0.05) {
      poseAcc.current = 0;
      onPose({ x: pos.x, y: pos.y, z: pos.z, yaw: yawRef.current, pitch: pitchRef.current, mode, locked: lockedProp, paintColor, tintColor, camoScore, pose: effPose, size: hiderSize });
    }
  });

  const rawPose: HiderPose = isSeeker ? "stand" : poseSel;
  let effPose: HiderPose = rawPose;
  if (!isSeeker && rawPose === "stand" && keys.crouch) effPose = "crouch_ball";
  const dims = dimsFor(effPose, isSeeker);
  const footOffset = dims.halfH + dims.radius;
  const showBody = mode !== "first" || visibleInFirst;
  const useCamouflage = !isSeeker && (lockedProp || effPose !== "stand");

  return (
    <RigidBody
      ref={body}
      colliders={false}
      mass={1}
      position={spawn}
      enabledRotations={[false, false, false]}
      linearDamping={0.25}
      friction={1}
      canSleep={false}
    >
      <CapsuleCollider key={`${effPose}-${dims.halfH}-${dims.radius}`} args={[dims.halfH, dims.radius]} />
      <group ref={visual} position={[0, -footOffset, 0]}>
        <group scale={isSeeker ? 1 : getSizeScale(hiderSize)}>
          {showBody && (
            isSeeker ? (
              <HunterModel motion={anim} />
            ) : useCamouflage ? (
              <CamouflageForm pose={effPose} paintColor={tintColor} paintFor={paintFor} locked={lockedProp} camoScore={camoScore} />
            ) : (
              <ChameleonHumanoid paintFor={paintFor} motion={anim} />
            )
          )}
        </group>
        {mode === "first" && !visibleInFirst && isSeeker && (
          <group ref={viewGun} position={[0.28, 1.02, -0.42]} rotation={[0, -0.12, 0]}>
            <HunterGun scale={0.72} />
          </group>
        )}
        {mode === "first" && !visibleInFirst && !isSeeker && (
          <mesh position={[0.25, 1.2, -0.5]} castShadow>
            <boxGeometry args={[0.08, 0.08, 0.5]} />
            <meshStandardMaterial color={tintColor} />
          </mesh>
        )}

      </group>
    </RigidBody>
  );
}
