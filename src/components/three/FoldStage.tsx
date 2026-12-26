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
  type Texture,
} from "three";
import {
  createFoldModel,
  foldPose,
  type FoldModel,
  type PanelFace,
  type TextureKey,
  type Vec3,
  usesSheetTextures,
} from "@/lib/fold";
import { TAB_DEPTH, folderCutaways, isFolderTotal, isWidePage } from "@/lib/folder";
import type { PageSource } from "@/lib/render/page";
import type { ZineTemplateId } from "@/types/zine";
import { pageTexture, posterTexture, sheetSideTexture } from "./textures";

export type TextureMap = Map<TextureKey, Texture>;

interface PanelGeometry {
  front: BufferGeometry;
  back: BufferGeometry;
  position: BufferAttribute;
  normal: BufferAttribute;
}

function createPanel(front: PanelFace, back: PanelFace): PanelGeometry {
  const position = new BufferAttribute(new Float32Array(12), 3);
  const normal = new BufferAttribute(new Float32Array(12), 3);
  const build = (face: PanelFace) => {
    const g = new BufferGeometry();
    g.setAttribute("position", position);
    g.setAttribute("normal", normal);
    g.setAttribute("uv", new BufferAttribute(new Float32Array(face.uv.flat()), 2));
    g.setIndex([0, 3, 2, 0, 2, 1]);
    return g;
  };
  return { front: build(front), back: build(back), position, normal };
}

export const TILT = { x: -0.42, y: 0.3 };
export const CAMERA_Z = 9;

/** Seberapa penuh layar terisi setelah dimiringkan dan kena perspektif. */
function screenFill(corners: Vec3[][], mid: number[], scale: number, vw: number, vh: number) {
  const [cx, sx] = [Math.cos(TILT.x), Math.sin(TILT.x)];
  const [cy, sy] = [Math.cos(TILT.y), Math.sin(TILT.y)];
  let fill = 0;
  for (const c of corners) {
    for (const p of c) {
      const [x, y, z] = p.map((v, i) => (v - mid[i]) * scale);
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const y1 = y * cx - z1 * sx;
      const depth = CAMERA_Z - (y * sx + z1 * cx);
      if (depth < 1) return Infinity;
      const near = CAMERA_Z / depth;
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
}: {
  model: FoldModel;
  textures: TextureMap;
  t: number;
  spin: { x: number; y: number };
  /** Diisi ukuran lembar di layar, untuk yang perlu memindahkannya. */
  extent?: { current: { w: number; h: number } };
}) {
  const group = useRef<Group>(null);
  const staples = useRef<Group>(null);
  const viewport = useThree((s) => s.viewport);
  const invalidate = useThree((s) => s.invalidate);
  const panels = useMemo(
    () => model.panels.map((p) => createPanel(p.front, p.back)),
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
    const pose = foldPose(model, t);
    const [cy, sy] = [Math.cos(pose.turnY), Math.sin(pose.turnY)];
    const [cz, sz] = [Math.cos(pose.turnZ), Math.sin(pose.turnZ)];
    const turn = ([x, y, z]: Vec3): Vec3 => {
      const tx = x * cy + z * sy;
      const tz = -x * sy + z * cy;
      return [tx * cz - y * sz, tx * sz + y * cz, tz];
    };
    const corners = pose.corners.map((c) => c.map(turn));

    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const c of corners) {
      for (const p of c) {
        for (let i = 0; i < 3; i++) {
          min[i] = Math.min(min[i], p[i]);
          max[i] = Math.max(max[i], p[i]);
        }
      }
    }
    const mid = min.map((v, i) => (v + max[i]) / 2);
    const sheetWidth = model.template === "saddle-stitch" || model.template === "folder-tabs" ? 2 : 4;
    // Zine yang sudah terlipat boleh membesar, tapi tetap terasa lebih kecil.
    const flat = (viewport.width * 0.84) / sheetWidth;
    let [low, scale] = [0, flat * (sheetWidth === 2 ? 1.25 : 2.1)];
    if (screenFill(corners, mid, scale, viewport.width, viewport.height) > 0.95) {
      let high = scale;
      for (let i = 0; i < 12; i++) {
        const middle = (low + high) / 2;
        if (screenFill(corners, mid, middle, viewport.width, viewport.height) > 0.95) high = middle;
        else low = middle;
      }
      scale = low;
    }

    if (extent) extent.current = { w: (max[0] - min[0]) * scale, h: (max[1] - min[1]) * scale };

    corners.forEach((c, i) => {
      const { position, normal } = panels[i];
      const [a, b, , d] = c;
      const u = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const v = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const n = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
      const len = Math.hypot(n[0], n[1], n[2]) || 1;
      c.forEach((p, k) => {
        position.setXYZ(k, (p[0] - mid[0]) * scale, (p[1] - mid[1]) * scale, (p[2] - mid[2]) * scale);
        normal.setXYZ(k, n[0] / len, n[1] / len, n[2] / len);
      });
      position.needsUpdate = true;
      normal.needsUpdate = true;
      panels[i].front.computeBoundingSphere();
      panels[i].back.computeBoundingSphere();
    });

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
  }, [model, panels, t, extent, viewport.width, viewport.height, invalidate]);

  useLayoutEffect(() => {
    group.current?.rotation.set(TILT.x + spin.x, TILT.y + spin.y, 0);
    invalidate();
  }, [spin, invalidate]);

  useEffect(() => invalidate(), [textures, invalidate]);

  const material = (face: PanelFace, side: typeof FrontSide | typeof BackSide, alpha: number) => {
    const map = face.page === null ? null : (textures.get(face.page) ?? null);
    return (
      <meshLambertMaterial
        key={`${map ? map.uuid : "kosong"}-${alpha < 1}`}
        map={map}
        color={map ? "#ffffff" : "#f7f2e6"}
        side={side}
        // Folder Tab: bagian bening di tekstur adalah kertas yang sudah dipotong.
        alphaTest={model.template === "folder-tabs" ? 0.5 : 0}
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
    const width = pages.length > 12 ? 384 : 512;
    // Folder Tab: halaman lebar punya aspek sendiri dan bagian terbuang yang bening.
    const folder = template === "folder-tabs" && isFolderTotal(pages.length);
    (async () => {
      const map: TextureMap = new Map();
      await Promise.all([
        ...pages.map(async (source, i) => {
          const wide = folder && isWidePage(i, pages.length);
          const texture = await pageTexture(
            source,
            wide ? aspect * (1 + TAB_DEPTH) : aspect,
            width,
            folder ? folderCutaways(i, pages.length) : []
          );
          made.push(texture);
          map.set(i + 1, texture);
        }),
        poster &&
          !usesSheetTextures(template) &&
          posterTexture(poster, aspect * 2, 1600).then((texture) => {
            made.push(texture);
            map.set("poster", texture);
          }),
        // Lipat Kincir dan Tulip memakai kedua sisi lembar cetak apa adanya.
        ...(usesSheetTextures(template)
          ? (["lembar-depan", "lembar-belakang"] as const).map(async (key, side) => {
              const texture = await sheetSideTexture(template, side, pages, poster, 1400);
              made.push(texture);
              map.set(key, texture);
            })
          : []),
      ]);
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
        dpr={[1, 2]}
        camera={{ position: [0, 0, CAMERA_Z], fov: 32, near: 0.5, far: 40 }}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={1.95} />
        <directionalLight
          position={[-3.5, 5, 8]}
          intensity={1.5}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-radius={9}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
          shadow-camera-far={24}
          shadow-bias={-0.002}
        />
        <Sheet model={model} textures={textures} t={t} spin={spin} />
        <mesh position={[0, 0, -1.7]} receiveShadow>
          <planeGeometry args={[40, 40]} />
          <shadowMaterial opacity={0.3} />
        </mesh>
      </Canvas>
    </div>
  );
}
