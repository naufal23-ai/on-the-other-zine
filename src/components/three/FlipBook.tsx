"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BackSide,
  FrontSide,
  PlaneGeometry,
  type Group,
  type Texture,
} from "three";
import type { PageSource } from "@/lib/render/page";
import { pageTexture } from "./textures";

const SEGMENTS = 18;
/** Hanya halaman di sekitar yang terbuka yang dimuat ke kartu grafis. */
const KEEP_AROUND = 2;
/** Pengguna yang meminta sedikit gerak langsung melihat halaman tujuannya. */
const easeFor = (delta: number, speed: number) =>
  matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 1 - Math.exp(-Math.min(delta, 0.05) * speed);

function useTextures(pages: PageSource[], aspect: number, spread: number) {
  const [textures, setTextures] = useState<Map<number, Texture>>(new Map());
  const cache = useRef(new Map<number, Texture>());
  const loading = useRef(new Set<number>());

  useEffect(() => {
    const store = cache.current;
    const busy = loading.current;
    return () => {
      store.forEach((t) => t.dispose());
      store.clear();
      busy.clear();
    };
  }, [pages, aspect]);

  useEffect(() => {
    let alive = true;
    const near = (page: number) => {
      const leaf = Math.floor(page / 2);
      return leaf >= spread - 1 - KEEP_AROUND && leaf <= spread + KEEP_AROUND;
    };
    for (const [page, texture] of cache.current) {
      if (!near(page)) {
        texture.dispose();
        cache.current.delete(page);
      }
    }
    pages.forEach((source, i) => {
      if (!near(i) || cache.current.has(i) || loading.current.has(i)) return;
      loading.current.add(i);
      pageTexture(source, aspect, 1024)
        .then((texture) => {
          loading.current.delete(i);
          if (!alive && !near(i)) {
            texture.dispose();
            return;
          }
          cache.current.set(i, texture);
          setTextures(new Map(cache.current));
        })
        .catch(() => loading.current.delete(i));
    });
    setTextures(new Map(cache.current));
    return () => {
      alive = false;
    };
  }, [pages, aspect, spread]);

  return textures;
}

function Leaf({
  index,
  total,
  open,
  aspect,
  front,
  back,
}: {
  index: number;
  total: number;
  open: boolean;
  aspect: number;
  front: Texture | null;
  back: Texture | null;
}) {
  const h = 1 / aspect;
  const geometry = useMemo(() => new PlaneGeometry(1, h, SEGMENTS, 1), [h]);
  const progress = useRef(open ? 1 : 0);
  const drawn = useRef(-1);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => invalidate(), [open, front, back, invalidate]);

  useFrame((_, delta) => {
    const target = open ? 1 : 0;
    const gap = target - progress.current;
    if (Math.abs(gap) > 0.0005) {
      progress.current += gap * easeFor(delta, 6.5);
      invalidate();
    } else {
      progress.current = target;
    }
    const p = progress.current;
    if (p === drawn.current) return;
    drawn.current = p;

    // Ujung kertas tertinggal di belakang pangkalnya, seperti dibalik jari.
    const position = geometry.attributes.position;
    const lift = Math.sin(Math.PI * p);
    const resting = Math.cos(Math.PI * p);
    const depth = -(index * (1 - p) + (total - 1 - index) * p) * 0.006;
    let x = 0;
    let z = depth + lift * 0.02;
    const step = 1 / SEGMENTS;
    for (let i = 0; i <= SEGMENTS; i++) {
      const s = i * step;
      if (i > 0) {
        const bend = 0.34 * Math.exp(-s * 7) * resting;
        const angle = Math.PI * p - lift * 0.75 * (s - 0.25) + bend;
        x += Math.cos(angle) * step;
        z += Math.sin(angle) * step;
      }
      position.setXYZ(i, x, h / 2, z);
      position.setXYZ(i + SEGMENTS + 1, x, -h / 2, z);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  // Sisi belakang dibaca dari kiri, jadi teksturnya dicerminkan.
  const mirrored = useMemo(() => {
    if (!back) return null;
    const t = back.clone();
    t.repeat.x = -1;
    t.offset.x = 1;
    t.needsUpdate = true;
    return t;
  }, [back]);
  useEffect(() => () => mirrored?.dispose(), [mirrored]);

  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow frustumCulled={false}>
        <meshLambertMaterial key={front?.uuid ?? "f"} map={front} color={front ? "#fff" : "#f7f2e6"} side={FrontSide} />
      </mesh>
      <mesh geometry={geometry} frustumCulled={false}>
        <meshLambertMaterial key={mirrored?.uuid ?? "b"} map={mirrored} color={mirrored ? "#fff" : "#f7f2e6"} side={BackSide} />
      </mesh>
    </>
  );
}

function Book({
  pages,
  aspect,
  spread,
}: {
  pages: PageSource[];
  aspect: number;
  spread: number;
}) {
  const leaves = Math.ceil(pages.length / 2);
  const textures = useTextures(pages, aspect, spread);
  const group = useRef<Group>(null);
  const viewport = useThree((s) => s.viewport);
  const invalidate = useThree((s) => s.invalidate);
  // Saat tertutup bukunya cuma selebar satu halaman, jadi boleh tampil lebih besar.
  const closed = spread === 0 || spread === leaves;
  const scale = Math.min(viewport.width * (closed ? 0.8 : 0.47), viewport.height * 0.78 * aspect);
  const shift = spread === 0 ? -0.5 : spread === leaves ? 0.5 : 0;
  const shown = useRef(scale);

  // Langsung di tempatnya saat pertama muncul, tanpa meluncur.
  useLayoutEffect(() => {
    group.current?.scale.setScalar(scale);
    group.current?.position.setX(shift * scale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => invalidate(), [shift, scale, invalidate]);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const gap = shift * scale - g.position.x;
    const grow = scale - shown.current;
    if (Math.abs(gap) > 0.001 || Math.abs(grow) > 0.001) {
      const ease = easeFor(delta, 6);
      g.position.x += gap * ease;
      shown.current += grow * ease;
      g.scale.setScalar(shown.current);
      invalidate();
    }
  });

  return (
    <group ref={group} rotation={[-0.1, 0, 0]}>
      {Array.from({ length: leaves }, (_, i) => (
        <Leaf
          key={i}
          index={i}
          total={leaves}
          open={i < spread}
          aspect={aspect}
          front={textures.get(i * 2) ?? null}
          back={textures.get(i * 2 + 1) ?? null}
        />
      ))}
    </group>
  );
}

/** `spread` = jumlah lembar yang sudah dibalik. */
export default function FlipBook({
  pages,
  aspect,
  spread,
  className = "",
}: {
  pages: PageSource[];
  aspect: number;
  spread: number;
  className?: string;
}) {
  return (
    <div className={className} aria-hidden="true">
      <Canvas
        flat
        shadows
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ position: [0, 0, 13], fov: 14, near: 1, far: 40 }}
        gl={{ alpha: true, antialias: true }}
      >
        <ambientLight intensity={2.2} />
        <directionalLight
          position={[-2.5, 4, 6]}
          intensity={1.2}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-radius={8}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
          shadow-bias={-0.002}
          shadow-normalBias={0.02}
        />
        <Book pages={pages} aspect={aspect} spread={spread} />
        <mesh position={[0, 0, -0.5]} receiveShadow>
          <planeGeometry args={[30, 30]} />
          <shadowMaterial opacity={0.3} />
        </mesh>
      </Canvas>
    </div>
  );
}
