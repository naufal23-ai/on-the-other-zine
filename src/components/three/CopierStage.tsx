"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  CanvasTexture,
  DoubleSide,
  Euler,
  Fog,
  MathUtils,
  Matrix4,
  Quaternion,
  SRGBColorSpace,
  Vector3,
  type Group,
  type Mesh,
  type MeshBasicMaterial,
  type PointLight,
  type Sprite,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { COPY, copierAt } from "@/lib/copier";
import { createFoldModel } from "@/lib/fold";
import { context2d, createCanvas } from "@/lib/render/images";
import {
  CAMERA_Z,
  Sheet,
  TILT,
  useSheetTextures,
  useSpin,
  type FoldStageProps,
  type TextureMap,
} from "./FoldStage";
import { DPR, SHADOW_MAP } from "./quality";
import { photocopyTexture } from "./textures";

/* Ukuran mesin memakai satuan sendiri; lantai di y = 0, pusat badan di x = z = 0. */
const BODY = { w: 3.2, d: 2.1 };
const GLASS_Y = 2.72;
const PAPER_W = 2.1;
const PAPER_H = PAPER_W / Math.SQRT2;
const TRAY = { x: -2.72, y: 1.92, tilt: -0.26 };
const CENTER = new Vector3(-0.95, 2.28, 0);
const BASE_ROTATION = { x: 0.4, y: 0.48 };
const COPIES = 5;

const PLASTIC = "#ecebe0";
const PANEL = "#d3d3c6";
const DARK = "#2b302d";

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const Q = (x: number, y = 0, z = 0) => new Quaternion().setFromEuler(new Euler(x, y, z));
const FACE_UP = Q(-Math.PI / 2);
const TRAY_TURN = Q(0, 0, TRAY.tilt).multiply(FACE_UP);
const TILT_INVERSE = Q(TILT.x, TILT.y).invert();
const SLOT = V(-0.5, 1.98, 0);
const REST = V(TRAY.x, TRAY.y + 0.06, 0);

function Box({
  size,
  at,
  color = PLASTIC,
  radius = 0.05,
  turn,
  children,
}: {
  size: [number, number, number];
  at: [number, number, number];
  color?: string;
  radius?: number;
  turn?: [number, number, number];
  children?: React.ReactNode;
}) {
  const [w, h, d] = size;
  const geometry = useMemo(
    () => new RoundedBoxGeometry(w, h, d, 3, Math.min(radius, w / 2.1, h / 2.1, d / 2.1)),
    [w, h, d, radius]
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={at} rotation={turn} castShadow receiveShadow>
      <meshLambertMaterial color={color} />
      {children}
    </mesh>
  );
}

function glowTexture() {
  const canvas = createCanvas(128, 128);
  const ctx = context2d(canvas);
  const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  glow.addColorStop(0, "rgba(190,255,220,1)");
  glow.addColorStop(0.18, "rgba(61,255,143,.62)");
  glow.addColorStop(0.5, "rgba(61,255,143,.16)");
  glow.addColorStop(1, "rgba(61,255,143,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

/** Tulisan di badan mesin: merek, ukuran laci, dan layar. */
function useLabel(text: string, options: { ink: string; paper: string; font: string; w: number; h: number }) {
  const { ink, paper, font, w, h } = options;
  const texture = useMemo(() => {
    const canvas = createCanvas(w, h);
    const ctx = context2d(canvas);
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = ink;
    ctx.font = font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, h / 2 + h * 0.04);
    const made = new CanvasTexture(canvas);
    made.colorSpace = SRGBColorSpace;
    made.anisotropy = 8;
    return made;
  }, [text, ink, paper, font, w, h]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function Drawer({ y, label }: { y: number; label: string }) {
  const texture = useLabel(label, { ink: "#2b302d", paper: "#f4f5ee", font: "700 40px sans-serif", w: 96, h: 56 });
  return (
    <group position={[0, y, BODY.d / 2]}>
      <Box size={[BODY.w - 0.16, 0.46, 0.12]} at={[0, 0, 0]} color={PANEL} />
      <Box size={[1.1, 0.11, 0.04]} at={[0, 0.07, 0.055]} color={DARK} radius={0.02} />
      <mesh position={[1.25, 0.04, 0.066]}>
        <planeGeometry args={[0.32, 0.19]} />
        <meshLambertMaterial map={texture} />
      </mesh>
    </group>
  );
}

/** Kursor dipasang di kanvas, karena pembungkusnya sudah memakai kursor geser. */
function setCursor(e: ThreeEvent<PointerEvent>, cursor: string) {
  if (e.nativeEvent.target instanceof HTMLCanvasElement) e.nativeEvent.target.style.cursor = cursor;
}

function ControlPanel({ status, onStart }: { status: string; onStart?: () => void }) {
  const screen = useLabel(status, { ink: "#5dffa3", paper: "#0a1c12", font: "700 34px monospace", w: 256, h: 88 });
  return (
    <group position={[0.62, 2.6, BODY.d / 2 + 0.24]} rotation={[0.42, 0, 0]}>
      <Box size={[2.1, 0.13, 0.62]} at={[0, 0, 0]} color="#4a514c" />
      <group position={[0, 0.071, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh position={[-0.56, 0, 0]}>
          <planeGeometry args={[0.8, 0.3]} />
          <meshBasicMaterial map={screen} />
        </mesh>
        {Array.from({ length: 12 }, (_, i) => (
          <mesh key={i} position={[0.06 + (i % 3) * 0.13, 0.17 - Math.floor(i / 3) * 0.115, 0.01]}>
            <planeGeometry args={[0.095, 0.075]} />
            <meshLambertMaterial color="#dfe2d8" />
          </mesh>
        ))}
        <mesh position={[0.62, 0.15, 0.01]}>
          <circleGeometry args={[0.065, 24]} />
          <meshLambertMaterial color="#e2513d" />
        </mesh>
      </group>
      {/* Tombol hijau besar, bisa dipencet sungguhan. */}
      <mesh
        position={[0.82, 0.09, 0.06]}
        onPointerDown={(e) => {
          e.stopPropagation();
          onStart?.();
        }}
        onPointerOver={(e) => setCursor(e, "pointer")}
        onPointerOut={(e) => setCursor(e, "")}
      >
        <cylinderGeometry args={[0.145, 0.155, 0.07, 32]} />
        <meshBasicMaterial color="#3dff8f" />
      </mesh>
    </group>
  );
}

function Machine({ status, onStart, lid }: { status: string; onStart?: () => void; lid: React.RefObject<Group | null> }) {
  const brand = useLabel("FOTOKOPI", { ink: "#f4f5ee", paper: "#2b302d", font: "900 58px 'Arial Black', sans-serif", w: 420, h: 84 });
  return (
    <>
      {/* Roda, laci, badan */}
      {[-1.3, 1.3].map((x) =>
        [-0.8, 0.8].map((z) => <Box key={`${x}${z}`} size={[0.22, 0.2, 0.22]} at={[x, 0.08, z]} color="#1c201e" />)
      )}
      <Box size={[BODY.w, 1.62, BODY.d]} at={[0, 0.96, 0]} />
      <Drawer y={0.44} label="A3" />
      <Drawer y={0.94} label="F4" />
      <Drawer y={1.44} label="A4" />
      {/* Celah keluar kertas di sisi kiri */}
      <Box size={[BODY.w - 0.12, 0.42, BODY.d - 0.1]} at={[0, 1.96, 0]} color="#8f958c" />
      <Box size={[0.08, 0.16, 1.75]} at={[-BODY.w / 2 + 0.05, 1.98, 0]} color="#101412" radius={0.02} />
      {/* Kepala scanner */}
      <Box size={[BODY.w + 0.14, 0.52, BODY.d + 0.1]} at={[0, 2.42, 0]} />
      <mesh position={[-0.92, 2.42, BODY.d / 2 + 0.056]}>
        <planeGeometry args={[1.2, 0.24]} />
        <meshLambertMaterial map={brand} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 2.685, 0]} receiveShadow>
        <planeGeometry args={[2.86, 1.86]} />
        <meshLambertMaterial color="#f0f1ea" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 2.69, 0]} receiveShadow>
        <planeGeometry args={[2.56, 1.62]} />
        <meshLambertMaterial color="#15302a" />
      </mesh>
      <ControlPanel status={status} onStart={onStart} />
      {/* Baki samping */}
      <group position={[TRAY.x, TRAY.y, 0]} rotation={[0, 0, TRAY.tilt]}>
        <Box size={[2.3, 0.06, 1.75]} at={[0, 0, 0]} color="#7d847c" />
        <Box size={[0.07, 0.26, 1.75]} at={[-1.13, 0.11, 0]} color="#7d847c" />
      </group>
      {/* Tutup berengsel di belakang, dengan pengumpan kertas di atasnya */}
      <group ref={lid} position={[0, 2.74, -BODY.d / 2 + 0.06]}>
        <Box size={[3.12, 0.15, 2.04]} at={[0, 0.09, 1.02]} />
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.008, 1.02]}>
          <planeGeometry args={[2.72, 1.76]} />
          <meshLambertMaterial color="#fbfbf6" />
        </mesh>
        <Box size={[0.95, 0.34, 1.8]} at={[-1.02, 0.32, 1.02]} color={PANEL} radius={0.1} />
        <Box size={[1.35, 0.05, 1.45]} at={[0.2, 0.36, 1.02]} color="#8f958c" turn={[0, 0, 0.2]} />
      </group>
    </>
  );
}

function Scene({
  template,
  aspect,
  pageCount,
  textures,
  t,
  spin,
  run,
  onStart,
}: {
  template: FoldStageProps["template"];
  aspect: number;
  pageCount: number;
  textures: TextureMap;
  t: number;
  spin: { x: number; y: number };
  run: number;
  onStart?: () => void;
}) {
  const model = useMemo(() => createFoldModel(template, aspect, pageCount), [template, aspect, pageCount]);
  const viewport = useThree((s) => s.viewport);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const extent = useRef({ w: 1, h: 1 });
  const machine = useRef<Group>(null);
  const lid = useRef<Group>(null);
  const rig = useRef<Group>(null);
  const bar = useRef<Mesh>(null);
  const glow = useRef<Sprite>(null);
  const lamp = useRef<PointLight>(null);
  const copies = useRef<Array<Mesh | null>>([]);
  const flare = useMemo(glowTexture, []);
  const copy = useMemo(
    () => (textures.size > 0 ? photocopyTexture(template, textures, pageCount) : null),
    [template, textures, pageCount]
  );
  useEffect(() => () => flare.dispose(), [flare]);
  useEffect(() => () => copy?.dispose(), [copy]);
  useEffect(() => {
    scene.fog = new Fog("#171b19", 30, 60);
    return () => {
      scene.fog = null;
    };
  }, [scene]);

  const s = copierAt(t);
  useEffect(() => invalidate(), [t, spin, copy, viewport.width, viewport.height, invalidate]);

  useFrame(() => {
    const m = machine.current;
    const paper = rig.current;
    if (!m || !paper || !lid.current) return;

    // Mesin mundur dan meredup saat kertasnya mulai dilipat di depan.
    const depth = -3.4 - s.recede * 1.6;
    const room = (CAMERA_Z - depth) / CAMERA_Z;
    const size = Math.min((viewport.width * room * 0.95) / 6, (viewport.height * room * 0.97) / 5.6);
    const shake = s.scanning ? Math.sin(t * 2600) * 0.006 : s.printing ? Math.sin(t * 1900) * 0.009 : 0;
    m.rotation.set(BASE_ROTATION.x + spin.x * 0.25, BASE_ROTATION.y + spin.y * 0.35, 0);
    m.scale.setScalar(size);
    const middle = CENTER.clone().multiplyScalar(size).applyEuler(m.rotation);
    m.position.set(-middle.x + shake, -middle.y + s.recede * viewport.height * 0.06, depth - middle.z);
    m.updateMatrixWorld();
    if (scene.fog instanceof Fog) {
      scene.fog.near = MathUtils.lerp(30, 10.5, s.recede);
      scene.fog.far = MathUtils.lerp(60, 19, s.recede);
    }

    lid.current.rotation.x = -s.lid;

    // Lampu pemindai
    const x = MathUtils.lerp(-1.2, 1.2, s.scan);
    if (bar.current && glow.current && lamp.current) {
      bar.current.visible = glow.current.visible = s.light > 0.01;
      bar.current.position.x = glow.current.position.x = lamp.current.position.x = x;
      (bar.current.material as MeshBasicMaterial).opacity = s.light;
      glow.current.material.opacity = s.light;
      lamp.current.intensity = s.light * 9 * size * size;
    }

    // Kertas: melayang, tengkurap di kaca, keluar di baki, lalu terbang ke depan.
    const turn = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(m.matrixWorld));
    const place = (at: Vector3, local: Quaternion) => {
      const fit = Math.min(PAPER_W / extent.current.w, PAPER_H / extent.current.h) * size;
      paper.position.copy(at).applyMatrix4(m.matrixWorld);
      paper.quaternion.copy(turn).multiply(local).multiply(TILT_INVERSE);
      paper.scale.setScalar(fit);
    };
    paper.visible = s.paper !== "hidden";
    if (s.paper === "loading") {
      const at = V(-0.35, 3.95, 1.5).lerp(V(0, GLASS_Y, 0), s.move);
      at.y += Math.sin(Math.PI * s.move) * 0.35;
      place(at, Q(MathUtils.lerp(-0.35, Math.PI / 2, s.move), 0, MathUtils.lerp(0.16, 0, s.move)));
    } else if (s.paper === "printing") {
      place(SLOT.clone().lerp(REST, s.move), FACE_UP.clone().slerp(TRAY_TURN, s.move));
    } else if (s.paper === "front") {
      place(REST, TRAY_TURN);
      const k = s.move;
      paper.position.multiplyScalar(1 - k);
      paper.position.y += Math.sin(Math.PI * k) * viewport.height * 0.12;
      paper.quaternion.slerp(new Quaternion(), k);
      // Satu ayunan kecil supaya terasa seperti kertas tertiup.
      paper.quaternion.multiply(Q(0, 0, Math.sin(Math.PI * 2 * k) * 0.16 * (1 - k)));
      paper.scale.setScalar(MathUtils.lerp(paper.scale.x, 1, k));
    }

    copies.current.forEach((mesh, i) => {
      if (!mesh) return;
      const out = s.copies(i);
      mesh.visible = out > 0;
      mesh.position.copy(SLOT).lerp(V(REST.x + (i % 2) * 0.05, REST.y + i * 0.016, (i % 3) * 0.05 - 0.05), out);
      mesh.quaternion.copy(FACE_UP).slerp(Q(0, ((i * 37) % 11) * 0.012 - 0.06, TRAY.tilt).multiply(FACE_UP), out);
    });
  });

  const done = Array.from({ length: COPIES }, (_, i) => s.copies(i)).filter((v) => v >= 1).length;
  const count = String(run * (COPIES + 1) + (t >= COPY.printed ? 1 + done : 0)).padStart(3, "0");
  const status = `${s.status} ${count}`;

  return (
    <>
      <ambientLight intensity={1.4 + s.recede * 0.5} color="#e8f0ea" />
      <directionalLight
        position={[-3, 7, 7]}
        intensity={1.75}
        color="#f1fff7"
        castShadow
        shadow-mapSize={SHADOW_MAP}
        shadow-radius={7}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={6}
        shadow-camera-bottom={-6}
        shadow-camera-far={28}
        shadow-bias={-0.002}
        shadow-normalBias={0.03}
      />
      <group ref={machine}>
        <Machine status={status} onStart={onStart} lid={lid} />
        <mesh ref={bar} position={[0, GLASS_Y - 0.01, 0]}>
          <boxGeometry args={[0.09, 0.03, 1.6]} />
          <meshBasicMaterial color="#d8ffe9" transparent fog={false} />
        </mesh>
        <sprite ref={glow} position={[0, GLASS_Y + 0.05, 0.5]} scale={[2.6, 2.6, 1]}>
          <spriteMaterial map={flare} blending={AdditiveBlending} depthTest={false} depthWrite={false} transparent fog={false} />
        </sprite>
        <pointLight ref={lamp} color="#4dff9b" position={[0, GLASS_Y + 0.12, 0.7]} />
        {copy &&
          Array.from({ length: COPIES }, (_, i) => (
            <mesh
              key={i}
              ref={(mesh) => {
                copies.current[i] = mesh;
              }}
              receiveShadow
            >
              <planeGeometry args={[PAPER_W, PAPER_H]} />
              <meshLambertMaterial map={copy} side={DoubleSide} />
            </mesh>
          ))}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[16, 12]} />
          <shadowMaterial opacity={0.5 - s.recede * 0.42} />
        </mesh>
      </group>
      <group ref={rig}>
        <Sheet model={model} textures={textures} t={s.fold} spin={s.paper === "front" ? spin : NO_SPIN} extent={extent} />
      </group>
    </>
  );
}

const NO_SPIN = { x: 0, y: 0 };

/** Hero malam: mesin fotokopi yang mencetak lembarnya, lalu lembar itu melipat jadi zine. */
export default function CopierStage({
  template,
  pages,
  poster,
  aspect,
  t,
  label,
  className = "",
  onReady,
  run = 0,
  onStart,
}: FoldStageProps & { run?: number; onStart?: () => void }) {
  const textures = useSheetTextures(template, pages, poster, aspect, onReady);
  const { spin, handlers } = useSpin();
  return (
    <div
      role="img"
      aria-label={label}
      className={`cursor-grab active:cursor-grabbing ${className}`}
      {...handlers}
    >
      <Canvas
        flat
        shadows
        frameloop="demand"
        dpr={DPR}
        camera={{ position: [0, 0, CAMERA_Z], fov: 32, near: 0.5, far: 50 }}
        gl={{ alpha: true, antialias: true }}
      >
        <Scene
          template={template}
          aspect={aspect}
          pageCount={pages.length}
          textures={textures}
          t={t}
          spin={spin}
          run={run}
          onStart={onStart}
        />
      </Canvas>
    </div>
  );
}
