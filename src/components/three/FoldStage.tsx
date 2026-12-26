"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  FrontSide,
  type Group,
  ShapeUtils,
  type Texture,
  Vector2,
  Vector3,
} from "three";
import {
  createFoldModel,
  foldPose,
  type FoldModel,
  type FoldPanel,
  type PanelFace,
  type TextureKey,
  type Vec3,
  TILT,
  sheetTextures,
} from "@/lib/fold";
import { isCalendar } from "@/lib/calendar";
import { TAB_DEPTH, isFolderTotal, isWidePage } from "@/lib/folder";
import { pageSizeAt } from "@/lib/imposition";
import type { PageSource } from "@/lib/render/page";
import type { ZineTemplateId } from "@/types/zine";
import { DPR, LIGHT, SHADOW_MAP } from "./quality";
import { pageTexture, posterTexture, sheetSideTexture, solidTexture } from "./textures";

export type TextureMap = Map<TextureKey, Texture>;

interface PanelGeometry {
  front: BufferGeometry;
  back: BufferGeometry;
  position: BufferAttribute;
  normal: BufferAttribute;
  /** Titik-titik panel (garis luar lalu lubang), pecahan dari sudut kiri-atas. */
  outline: Array<[number, number]>;
}

const RECTANGLE: PanelGeometry["outline"] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

/** Titik di dalam panel dari keempat sudutnya, dibaca searah jarum jam dari kiri atas. */
const within = ([a, b, c, d]: ArrayLike<number>[], [s, r]: [number, number], axis: number) =>
  (1 - r) * ((1 - s) * a[axis] + s * b[axis]) + r * ((1 - s) * d[axis] + s * c[axis]);

/** Panel bergaris luar bebas dipotong jadi segitiga, semuanya menghadap depan. */
function triangles(outline: PanelGeometry["outline"], hole: PanelGeometry["outline"]): number[] {
  if (outline === RECTANGLE && !hole.length) return [0, 3, 2, 0, 2, 1];
  const points = [...outline, ...hole].map(([x, y]) => new Vector2(x, -y));
  const rim = points.slice(0, outline.length);
  const holes = hole.length ? [points.slice(outline.length)] : [];
  return ShapeUtils.triangulateShape(rim, holes).flatMap(([a, b, c]) => {
    const [p, q, r] = [points[a], points[b], points[c]];
    const turn = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
    return turn > 0 ? [a, b, c] : [a, c, b];
  });
}

function createPanel({ front, back, outline: rim = RECTANGLE, hole = [] }: FoldPanel): PanelGeometry {
  const outline = [...rim, ...hole];
  const position = new BufferAttribute(new Float32Array(outline.length * 3), 3);
  const normal = new BufferAttribute(new Float32Array(outline.length * 3), 3);
  const index = triangles(rim, hole);
  const build = (face: PanelFace) => {
    const uv = outline.flatMap((at) => [within(face.uv, at, 0), within(face.uv, at, 1)]);
    const g = new BufferGeometry();
    g.setAttribute("position", position);
    g.setAttribute("normal", normal);
    g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(index);
    return g;
  };
  return { front: build(front), back: build(back), position, normal, outline };
}

export { TILT };
export const CAMERA_Z = 9;
/**
 * Folder Tab dilihat hampir tegak lurus dengan lensa panjang, seperti difoto
 * dari atas meja: tabnya terbaca dan daun yang berdiri tidak menabrak layar.
 */
const DESK_VIEW = { tilt: { x: -0.2, y: 0.08 }, z: 24, fov: 12.27, near: 14, far: 40 };

/** Yang bukan lembar rata: bayangannya dua sisi, dan lantainya jauh di belakang. */
const isObject = (template: ZineTemplateId) => template === "tunnel-book" || isCalendar(template);
/** Jadinya kecil dan dilihat lama, jadi boleh membesar sampai memenuhi layar. */
const fillsStage = (template: ZineTemplateId) =>
  isCalendar(template) || template === "pocket-comic" || template === "stitch-card";
const RING_AXIS = new Vector3(0, 0, 1);

/** Seberapa penuh layar terisi setelah dimiringkan dan kena perspektif. */
function screenFill(
  corners: Vec3[][],
  mid: number[],
  scale: number,
  vw: number,
  vh: number,
  tilt: { x: number; y: number },
  cameraZ: number
) {
  const [cx, sx] = [Math.cos(tilt.x), Math.sin(tilt.x)];
  const [cy, sy] = [Math.cos(tilt.y), Math.sin(tilt.y)];
  let fill = 0;
  for (const c of corners) {
    for (const p of c) {
      const [x, y, z] = p.map((v, i) => (v - mid[i]) * scale);
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const y1 = y * cx - z1 * sx;
      const depth = cameraZ - (y * sx + z1 * cx);
      if (depth < 1) return Infinity;
      const near = cameraZ / depth;
      fill = Math.max(fill, (Math.abs(x1) * near) / (vw / 2), (Math.abs(y1) * near) / (vh / 2));
    }
  }
  return fill;
}

export function Sheet({
  model,
  textures,
  t,
  spin,
  extent,
  tilt = TILT,
  cameraZ = CAMERA_Z,
}: {
  model: FoldModel;
  textures: TextureMap;
  t: number;
  spin: { x: number; y: number };
  /** Diisi ukuran lembar di layar, untuk yang perlu memindahkannya. */
  extent?: { current: { w: number; h: number } };
  tilt?: { x: number; y: number };
  cameraZ?: number;
}) {
  const group = useRef<Group>(null);
  const staples = useRef<Group>(null);
  const rings = useRef<Group>(null);
  const viewport = useThree((s) => s.viewport);
  const invalidate = useThree((s) => s.invalidate);
  const panels = useMemo(
    () => model.panels.map(createPanel),
    [model]
  );
  // Panel yang sedang memudar (kartu sampul Lipat Kincir).
  const opacity = useMemo(() => foldPose(model, t).opacity, [model, t]);

  useEffect(
    () => () =>
      panels.forEach((p) => {
        p.front.dispose();
        p.back.dispose();
      }),
    [panels]
  );

  useLayoutEffect(() => {
    // Panggung yang sedang tersembunyi berukuran nol; skalanya tidak bisa dihitung.
    if (!(viewport.width > 0 && viewport.height > 0)) return;
    const pose = foldPose(model, t);
    const [cy, sy] = [Math.cos(pose.turnY), Math.sin(pose.turnY)];
    const [cz, sz] = [Math.cos(pose.turnZ), Math.sin(pose.turnZ)];
    const turn = ([x, y, z]: Vec3): Vec3 => {
      const tx = x * cy + z * sy;
      const tz = -x * sy + z * cy;
      return [tx * cz - y * sz, tx * sz + y * cz, tz];
    };
    const corners = pose.corners.map((c) => c.map(turn));

    const { frame } = pose;
    const min = frame ? [...frame.min] : [Infinity, Infinity, Infinity];
    const max = frame ? [...frame.max] : [-Infinity, -Infinity, -Infinity];
    if (!frame) {
      for (const c of corners) {
        for (const p of c) {
          for (let i = 0; i < 3; i++) {
            min[i] = Math.min(min[i], p[i]);
            max[i] = Math.max(max[i], p[i]);
          }
        }
      }
    }
    // Yang harus muat di layar: seluruh panel, atau bingkai tetap beserta daun yang berdiri.
    const visible: Vec3[][] = frame?.points
      ? [frame.points]
      : frame
      ? [
          [min[0], max[0]].flatMap((x) => [min[1], max[1]].map((y): Vec3 => [x, y, max[2]])),
          [min[1], max[1]].map((y): Vec3 => [0, y, frame.reach]),
        ]
      : corners;
    const fills = (scale: number) =>
      screenFill(visible, mid, scale, viewport.width, viewport.height, tilt, cameraZ) > 0.95;
    const mid = min.map((v, i) => (v + max[i]) / 2);
    const sheetWidth = model.template === "saddle-stitch" || model.template === "folder-tabs" ? 2 : 4;
    // Zine yang sudah terlipat boleh membesar, tapi tetap terasa lebih kecil.
    const flat = (viewport.width * 0.84) / sheetWidth;
    let [low, scale] = [0, flat * (sheetWidth === 2 ? 1.25 : fillsStage(model.template) ? 5 : 2.1)];
    if (fills(scale)) {
      let high = scale;
      for (let i = 0; i < 12; i++) {
        const middle = (low + high) / 2;
        if (fills(middle)) high = middle;
        else low = middle;
      }
      scale = low;
    }

    // Satu angka tidak sah merusak seluruh gambar; lebih baik bentuk terakhir dipertahankan.
    if (![scale, ...mid, ...corners.flat(2)].every(Number.isFinite)) return;

    if (extent) extent.current = { w: (max[0] - min[0]) * scale, h: (max[1] - min[1]) * scale };

    corners.forEach((c, i) => {
      const { position, normal, outline } = panels[i];
      const [a, b, , d] = c;
      const u = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const n = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
      const len = Math.hypot(n[0], n[1], n[2]) || 1;
      outline.forEach((at, k) => {
        const [x, y, z] = [0, 1, 2].map((axis) => (within(c, at, axis) - mid[axis]) * scale);
        position.setXYZ(k, x, y, z);
        normal.setXYZ(k, n[0] / len, n[1] / len, n[2] / len);
      });
      position.needsUpdate = true;
      normal.needsUpdate = true;
      panels[i].front.computeBoundingSphere();
      panels[i].back.computeBoundingSphere();
    });

    if (rings.current && pose.rings) {
      const { centers, axis, radius } = pose.rings;
      rings.current.visible = radius > 0.01;
      const facing = new Vector3(...axis).normalize();
      rings.current.children.forEach((ring, i) => {
        const at = centers[i];
        ring.position.set((at[0] - mid[0]) * scale, (at[1] - mid[1]) * scale, (at[2] - mid[2]) * scale);
        ring.quaternion.setFromUnitVectors(RING_AXIS, facing);
        ring.scale.setScalar(Math.max(radius, 1e-3) * scale);
      });
    }

    if (staples.current) {
      staples.current.visible = pose.spine !== null;
      if (pose.spine) {
        staples.current.position.set(
          (pose.spine.x - mid[0]) * scale,
          (-0.5 / model.aspect - mid[1]) * scale,
          (pose.spine.z - mid[2]) * scale
        );
        staples.current.scale.setScalar(scale * pose.spine.opacity);
      }
    }
    invalidate();
  }, [model, panels, t, extent, viewport.width, viewport.height, tilt, cameraZ, invalidate]);

  useLayoutEffect(() => {
    group.current?.rotation.set(tilt.x + spin.x, tilt.y + spin.y, 0);
    invalidate();
  }, [spin, tilt, invalidate]);

  useEffect(() => invalidate(), [textures, invalidate]);

  const material = (face: PanelFace, side: typeof FrontSide | typeof BackSide, alpha: number) => {
    const map = face.page === null ? null : (textures.get(face.page) ?? null);
    return (
      <meshLambertMaterial
        key={`${map ? map.uuid : "kosong"}-${alpha < 1}`}
        map={map}
        color={map ? "#ffffff" : "#f7f2e6"}
        side={side}
        // Tanpa ini hanya daun yang membelakangi lampu yang berbayang.
        shadowSide={model.template === "folder-tabs" || isObject(model.template) ? DoubleSide : null}
        transparent={alpha < 1}
        opacity={alpha}
      />
    );
  };

  return (
    <group ref={group}>
      {model.panels.map((panel, i) => {
        const alpha = opacity?.[i] ?? 1;
        return (
          <group key={panel.id} visible={alpha > 0}>
            <mesh geometry={panels[i].front} castShadow={alpha === 1} frustumCulled={false}>
              {material(panel.front, FrontSide, alpha)}
            </mesh>
            <mesh geometry={panels[i].back} frustumCulled={false}>
              {material(panel.back, BackSide, alpha)}
            </mesh>
          </group>
        );
      })}
      {model.rings && (
        <group ref={rings} visible={false}>
          {Array.from({ length: model.rings.count }, (_, i) => (
            <mesh key={i} castShadow>
              {/* Jari-jarinya 1 dan tebalnya pecahan itu; besarnya diatur lewat skala. */}
              <torusGeometry args={[1, model.rings!.tube, 6, 28]} />
              <meshLambertMaterial color="#c9ced3" />
            </mesh>
          ))}
        </group>
      )}
      {model.template === "saddle-stitch" && (
        <group ref={staples} visible={false}>
          {[-0.36, 0.36].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <boxGeometry args={[0.035, 0.16, 0.06]} />
              <meshLambertMaterial color="#aeb4ba" side={DoubleSide} />
            </mesh>
          ))}
        </group>
      )}
    </group>
  );
}

export interface FoldStageProps {
  template: ZineTemplateId;
  pages: PageSource[];
  poster?: PageSource;
  /** Lebar dibagi tinggi satu halaman. */
  aspect: number;
  t: number;
  label: string;
  className?: string;
  onReady?: () => void;
}

/** Memuat tekstur semua halaman; peta kosong berarti belum siap. */
export function useSheetTextures(
  template: ZineTemplateId,
  pages: PageSource[],
  poster: PageSource | undefined,
  aspect: number,
  onReady?: () => void
) {
  const [textures, setTextures] = useState<TextureMap>(new Map());
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    let alive = true;
    const made: Texture[] = [];
    const folder = template === "folder-tabs" && isFolderTotal(pages.length);
    const width = template === "stitch-card" ? 1000 : folder ? 640 : pages.length > 12 ? 384 : 512;
    // Folder Tab: hanya halaman yang terlihat di simulator, supaya hurufnya boleh lebih tajam.
    const calendar = isCalendar(template);
    const shown = folder || calendar
      ? new Set(createFoldModel(template, aspect, pages.length).panels.flatMap((p) => [p.front.page, p.back.page]))
      : null;
    (async () => {
      const map: TextureMap = new Map();
      await Promise.all([
        ...pages.map(async (source, i) => {
          if (shown && !shown.has(i + 1)) return;
          const wide = folder && isWidePage(i, pages.length);
          const size = calendar ? pageSizeAt(template, "A4", false, i, pages.length) : null;
          const shape = size ? size.w / size.h : wide ? aspect * (1 + TAB_DEPTH) : aspect;
          const texture = await pageTexture(source, shape, width);
          made.push(texture);
          map.set(i + 1, texture);
        }),
        poster &&
          !sheetTextures(template).length &&
          posterTexture(poster, aspect * 2, 1600).then((texture) => {
            made.push(texture);
            map.set("poster", texture);
          }),
        // Yang halamannya terpotong-potong memakai sisi lembar cetaknya apa adanya.
        ...sheetTextures(template).map(async (key, side) => {
          const width = template === "flexagon" ? (LIGHT ? 1600 : 2400) : 1400;
          const texture = await sheetSideTexture(template, side, pages, poster, width);
          made.push(texture);
          map.set(key, texture);
        }),
      ]);
      if (template === "tunnel-book") {
        pages.forEach((page, i) => {
          const texture = solidTexture(page.background ?? "#ffffff");
          made.push(texture);
          map.set(`dinding-${i + 1}`, texture);
        });
      }
      if (template === "stitch-card") {
        for (const [key, look] of [["kartu-polos", "polos"], ["kartu-lubang", "lubang"]] as const) {
          const texture = await pageTexture(pages[0].variant?.(look) ?? pages[0], aspect, width);
          made.push(texture);
          map.set(key, texture);
        }
      }
      if (template === "pocket-comic") {
        for (const [key, color] of [["punggung-luar", pages[0].background], ["punggung-dalam", null]] as const) {
          const texture = solidTexture(color ?? "#ffffff");
          made.push(texture);
          map.set(key, texture);
        }
      }
      if (folder) {
        for (const [key, page] of [["punggung-luar", 0], ["punggung-dalam", 1]] as const) {
          const texture = solidTexture(pages[page].background ?? "#ffffff");
          made.push(texture);
          map.set(key, texture);
        }
      }
      if (!alive) {
        made.forEach((m) => m.dispose());
        return;
      }
      setTextures(map);
      readyRef.current?.();
    })();
    return () => {
      alive = false;
      made.forEach((m) => m.dispose());
    };
  }, [template, pages, poster, aspect]);

  return textures;
}

/** Putar dengan menyeret; gulir vertikal di HP tetap jalan. */
export function useSpin() {
  const [spin, setSpin] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; from: { x: number; y: number } } | null>(null);
  const stop = () => {
    drag.current = null;
  };
  const handlers = {
    style: { touchAction: "pan-y" } as const,
    onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { x: e.clientX, y: e.clientY, from: spin };
    },
    onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
      const start = drag.current;
      if (!start) return;
      const x = start.from.x + (e.clientY - start.y) * 0.006;
      setSpin({
        x: Math.min(1.1, Math.max(-0.7, x)),
        y: start.from.y + (e.clientX - start.x) * 0.009,
      });
    },
    onPointerUp: stop,
    onPointerCancel: stop,
  };
  return { spin, handlers };
}

export default function FoldStage({
  template,
  pages,
  poster,
  aspect,
  t,
  label,
  className = "",
  onReady,
}: FoldStageProps) {
  const model = useMemo(
    () => createFoldModel(template, aspect, pages.length),
    [template, aspect, pages.length]
  );
  const textures = useSheetTextures(template, pages, poster, aspect, onReady);
  const { spin, handlers } = useSpin();
  const desk = template === "folder-tabs";
  const camera = desk ? DESK_VIEW : { tilt: TILT, z: CAMERA_Z, fov: 32, near: 0.5, far: 40 };

  return (
    <div
      role="img"
      aria-label={label}
      className={`cursor-grab active:cursor-grabbing ${className}`}
      {...handlers}
    >
      <Canvas
        // Kamera hanya dibaca saat kanvas dibuat.
        key={desk ? "meja" : "lembar"}
        flat
        shadows
        frameloop="demand"
        dpr={DPR}
        camera={{ position: [0, 0, camera.z], fov: camera.fov, near: camera.near, far: camera.far }}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={1.95} />
        <directionalLight
          position={[-3.5, 5, 8]}
          intensity={1.5}
          castShadow
          shadow-mapSize={SHADOW_MAP}
          shadow-radius={9}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
          shadow-camera-far={24}
          shadow-bias={-0.002}
        />
        <Sheet model={model} textures={textures} t={t} spin={spin} tilt={camera.tilt} cameraZ={camera.z} />
        <mesh position={[0, 0, desk ? -0.85 : isObject(template) ? -4.6 : -1.7]} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <shadowMaterial opacity={0.3} />
        </mesh>
      </Canvas>
    </div>
  );
}
