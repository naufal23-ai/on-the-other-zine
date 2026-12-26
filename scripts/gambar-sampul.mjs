/**
 * Membuat ilustrasi sampul contoh di public/art. Jalankan: node scripts/gambar-sampul.mjs
 * Gaya: cetak riso, tinta datar yang saling menimpa (multiply) dan raster titik.
 */
import { mkdirSync, writeFileSync } from "node:fs";

const W = 300;
const H = 424;
const OUT = new URL("../public/art/", import.meta.url);
mkdirSync(OUT, { recursive: true });

const PINK = "#ff4f9a";
const BLUE = "#1d4fb8";
const YELLOW = "#ffd02e";
const GREEN = "#0f6b52";
const RED = "#e2402b";
const INK = "#161513";
const PAPER = "#f6f1e4";

const f = (n) => Number(n.toFixed(1));
const M = 'style="mix-blend-mode:multiply"';

function save(name, body, { w = W, h = H, bg } = {}) {
  const ground = bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : "";
  writeFileSync(
    new URL(`${name}.svg`, OUT),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 4}" height="${h * 4}">${ground}${body}</svg>\n`
  );
}

/** Raster titik dari fungsi kegelapan (0..1). */
function halftone(dark, { cell = 5, x0 = 0, y0 = 0, x1 = W, y1 = H, color = INK, angle = 45 } = {}) {
  const a = (angle * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const reach = Math.ceil((x1 - x0 + y1 - y0) / cell);
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  let d = "";
  for (let i = -reach; i <= reach; i++) {
    for (let j = -reach; j <= reach; j++) {
      const x = cx + (i * cos - j * sin) * cell;
      const y = cy + (i * sin + j * cos) * cell;
      if (x < x0 || x > x1 || y < y0 || y > y1) continue;
      const r = Math.sqrt(Math.min(1, Math.max(0, dark(x, y)))) * cell * 0.72;
      if (r < cell * 0.1) continue;
      d += `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0`;
    }
  }
  return `<path fill="${color}" d="${d}" ${M}/>`;
}

const rnd = (() => {
  let s = 7;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
})();

/* ---------- 1. Catatan Warung Kopi ---------- */
{
  const steam = [0, 1, 2]
    .map((i) => {
      const x = 118 + i * 30;
      return `<path d="M${x} 236c-18-22 16-34 0-58s14-34 2-54" fill="none" stroke="${PAPER}" stroke-width="7" stroke-linecap="round" opacity=".9"/>`;
    })
    .join("");
  save(
    "kopi",
    `<circle cx="212" cy="214" r="96" fill="${PINK}"/>
     ${halftone((x, y) => (Math.hypot(x - 212, y - 214) < 96 ? (y - 140) / 260 : 0), { color: BLUE, cell: 5.4, x0: 110, y0: 116, x1: 300, y1: 312 })}
     ${steam}
     <path d="M0 352h300v72H0z" fill="${YELLOW}"/>
     <path d="M0 352h300v7H0z" fill="${INK}"/>
     <ellipse cx="148" cy="378" rx="104" ry="17" fill="${PAPER}"/><ellipse cx="148" cy="376" rx="74" ry="9" fill="#d9cfb8"/>
     <path d="M88 246h120l-11 116c-1 8-6 12-14 12h-70c-8 0-13-4-14-12z" fill="${PAPER}" opacity=".96"/>
     <path d="M93 274h110l-8 84c-1 6-5 9-11 9h-72c-6 0-10-3-11-9z" fill="#3a1d12"/>
     <path d="M99 338h98l-2 20c-1 6-5 9-11 9h-72c-6 0-10-3-11-9z" fill="${INK}"/>
     <path d="M93 274h110l-1 9H94z" fill="#a9693a"/>
     <path d="M206 268c34-6 46 10 40 32s-26 32-46 28l2-14c14 2 24-6 27-17s-6-17-24-14z" fill="${PAPER}"/>
     <path d="M104 256l7 96" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".5"/>
     <path d="M168 232l22-92 9 2-20 92z" fill="${RED}"/>`,
    { bg: BLUE }
  );
}

/* ---------- 2. Peta Bunyi: garis kontur ---------- */
function contours(field, levels, step, w, h) {
  const nx = Math.ceil(w / step) + 1;
  const ny = Math.ceil(h / step) + 1;
  const g = Array.from({ length: ny }, (_, j) =>
    Array.from({ length: nx }, (_, i) => field(i * step, j * step))
  );
  return levels.map((lv) => {
    const segs = [];
    const mix = (a, b) => (lv - a) / (b - a);
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        const [a, b, c, d] = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]];
        const pts = [];
        if (a < lv !== b < lv) pts.push([i + mix(a, b), j]);
        if (b < lv !== c < lv) pts.push([i + 1, j + mix(b, c)]);
        if (d < lv !== c < lv) pts.push([i + mix(d, c), j + 1]);
        if (a < lv !== d < lv) pts.push([i, j + mix(a, d)]);
        for (let k = 0; k + 1 < pts.length; k += 2) segs.push([pts[k], pts[k + 1]]);
      }
    }
    // Sambung ruas jadi garis panjang supaya berkasnya kecil.
    const key = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
    const ends = new Map();
    segs.forEach((s, i) => s.forEach((p) => {
      const k = key(p);
      ends.set(k, [...(ends.get(k) ?? []), i]);
    }));
    const used = new Set();
    let path = "";
    const walk = (start, from) => {
      let cur = from;
      const line = [cur];
      let i = start;
      while (i !== undefined && !used.has(i)) {
        used.add(i);
        const [p, q] = segs[i];
        cur = key(p) === key(cur) ? q : p;
        line.push(cur);
        i = ends.get(key(cur)).find((n) => !used.has(n));
      }
      path += "M" + line.map((p) => `${f(p[0] * step)} ${f(p[1] * step)}`).join("L");
    };
    segs.forEach((s, i) => {
      if (used.has(i)) return;
      const loose = s.find((p) => ends.get(key(p)).length === 1);
      if (loose) walk(i, loose);
    });
    segs.forEach((s, i) => !used.has(i) && walk(i, s[0]));
    return path;
  });
}
{
  const hills = [
    [70, 250, 60, 1], [220, 190, 74, 1.1], [180, 350, 56, 0.9], [40, 390, 50, 0.7],
    [280, 330, 40, 0.8], [130, 150, 40, 0.5],
  ];
  const field = (x, y) =>
    hills.reduce((s, [cx, cy, r, a]) => s + a * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * r * r)), 0) +
    0.05 * Math.sin(x / 17) * Math.cos(y / 23);
  const levels = Array.from({ length: 15 }, (_, i) => 0.14 + i * 0.075);
  const lines = contours(field, levels, 4, W, H);
  const art = lines
    .map((d, i) => `<path d="${d}" fill="none" stroke="${i % 4 === 3 ? YELLOW : PAPER}" stroke-width="${i % 4 === 3 ? 2.6 : 1.3}"/>`)
    .join("");
  const spots = hills
    .slice(0, 5)
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r * 0.52}" fill="${PINK}"/>`)
    .join("");
  // Kontur memudar di atas supaya judul di sampul tetap terbaca.
  const fade = `<defs><linearGradient id="p" x2="0" y2="1"><stop offset=".55" stop-color="${BLUE}"/><stop offset="1" stop-color="${BLUE}" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="152" fill="url(#p)"/>`;
  save("bunyi", spots + art + fade, { bg: BLUE });

  // Versi poster: medan lebih besar, tanpa ruang kosong untuk judul.
  const big = [
    [80, 120, 70, 1.2], [230, 90, 56, 0.9], [200, 260, 84, 1.3], [60, 300, 60, 1],
    [130, 390, 60, 0.8], [285, 380, 50, 0.9],
  ];
  const fieldBig = (x, y) =>
    big.reduce((s, [cx, cy, r, a]) => s + a * Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (2 * r * r)), 0) +
    0.06 * Math.sin(x / 19) * Math.cos(y / 15);
  const bigLines = contours(fieldBig, Array.from({ length: 20 }, (_, i) => 0.12 + i * 0.064), 4, W, H);
  save(
    "bunyi-poster",
    big.map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r * 0.6}" fill="${i % 2 ? YELLOW : BLUE}"/>`).join("") +
      bigLines.map((d, i) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${i % 5 === 4 ? 2.8 : 1.2}"/>`).join(""),
    { bg: PINK }
  );
}

/* ---------- 3. Struk belanja ---------- */
{
  const rows = Array.from({ length: 11 }, (_, i) => {
    const y = 196 + i * 13;
    const a = 26 + Math.floor(rnd() * 44);
    const b = 14 + Math.floor(rnd() * 16);
    return `<path d="M92 ${y}h${a}M${204 - b} ${y}h${b}" stroke="${INK}" stroke-width="4"/>`;
  }).join("");
  let bars = "";
  for (let x = 92; x < 204; ) {
    const w = 1 + Math.floor(rnd() * 4);
    bars += `<path d="M${x} 356h${w}v30h-${w}z" fill="${INK}"/>`;
    x += w + 1 + Math.floor(rnd() * 3);
  }
  const zig = Array.from({ length: 13 }, (_, i) => `L${218 - i * 11.7} ${i % 2 ? 398 : 408}`).join("");
  save(
    "struk",
    `<path d="M0 300C70 250 120 330 190 286s80-20 110-40v178H0z" fill="${YELLOW}"/>
     <path d="M92 172c30 14 96 10 138 0v236H92z" fill="${INK}" opacity=".28"/>
     <path d="M78 150c18 12 34 12 70 6s56-6 70 4v248${zig}L78 398z" fill="${PAPER}"/>
     <path d="M78 150c18 12 34 12 70 6s56-6 70 4v16c-18-9-36-9-70-4s-52 4-70-6z" fill="#ddd3bd"/>
     ${rows}<path d="M92 342h112" stroke="${INK}" stroke-width="1.6" stroke-dasharray="4 3"/>${bars}
     <path d="M168 316c12-20 40-10 26 12-6 9-16 15-26 22-9-8-19-14-24-24-9-22 18-30 24-10z" fill="${PINK}" ${M}/>`,
    { bg: GREEN }
  );
}

/* ---------- 4. Pelabuhan: foto raster ---------- */
{
  const inHull = (x, y) => {
    const top = 292 - 18 * Math.sin(((x - 50) / 210) * Math.PI) ** 0.5 * -0.2 + (x < 70 ? (x - 70) * 0.9 : 0) + (x > 225 ? (225 - x) * 0.5 : 0);
    return x > 42 && x < 262 && y > top && y < 326 - (x < 80 ? (80 - x) * 0.7 : 0);
  };
  const mast = (x, y, mx, y0) => Math.abs(x - mx) < 2.4 && y > y0 && y < 296;
  const sail = (x, y, mx, y0, len) => {
    const t = (y - y0) / (284 - y0);
    return t > 0 && t < 1 && x > mx + 4 && x < mx + 4 + len * t * (1 - 0.15 * t);
  };
  const dark = (x, y) => {
    if (y > 328) {
      const ripple = 0.5 + 0.5 * Math.sin(y * 0.9 + Math.sin(x / 13) * 2.2);
      const glint = Math.abs(x - 214) < 14 + (y - 328) * 0.35 ? 0.42 : 0;
      return 0.34 + 0.5 * ripple - glint;
    }
    if (inHull(x, y)) return y < 300 ? 0.62 : 0.98;
    if (mast(x, y, 116, 168) || mast(x, y, 184, 186)) return 1;
    if (sail(x, y, 116, 176, 58)) return 0.5 + 0.2 * Math.sin(x / 5);
    if (sail(x, y, 184, 194, 52)) return 0.36 + 0.2 * Math.sin(x / 5);
    if (Math.hypot(x - 214, y - 226) < 40) return 0.02;
    const cranes = (x > 6 && x < 12 && y > 236) || (y > 238 && y < 243 && x < 52) || (x > 280 && x < 285 && y > 256) || (y > 256 && y < 261 && x > 238);
    if (cranes) return 0.8;
    return 0.08 + ((y - 120) / 230) * 0.4;
  };
  save("kalimas", halftone(dark, { cell: 4.6, color: INK }) , { bg: "#f3b8a4" });
}

/* ---------- 5. Poster mesin cetak ---------- */
{
  const sheet = (x, y, r, c) =>
    `<g transform="translate(${x} ${y}) rotate(${r})"><rect width="52" height="70" fill="${c}"/><path d="M8 12h36M8 22h36M8 32h24" stroke="${INK}" stroke-width="4"/></g>`;
  save(
    "mesin",
    `<circle cx="150" cy="250" r="138" fill="${YELLOW}"/>
     ${halftone((x, y) => (Math.hypot(x - 150, y - 250) < 138 ? 0.62 - Math.hypot(x - 96, y - 180) / 330 : 0), { color: RED, cell: 6, x0: 10, y0: 110, x1: 290, y1: 390 })}
     ${sheet(22, 128, -18, PAPER)}${sheet(226, 118, 16, PAPER)}${sheet(122, 116, 5, PINK)}
     <path d="M52 218h196v148H52z" fill="${BLUE}"/><path d="M52 218h196v26H52z" fill="${INK}"/>
     <path d="M36 366h228v18H36z" fill="${INK}"/><path d="M66 384h20v16H66zM214 384h20v16h-20z" fill="${INK}"/>
     <ellipse cx="112" cy="290" rx="30" ry="25" fill="${PAPER}"/><ellipse cx="188" cy="290" rx="30" ry="25" fill="${PAPER}"/>
     <circle cx="118" cy="292" r="12" fill="${INK}"/><circle cx="194" cy="292" r="12" fill="${INK}"/>
     <circle cx="122" cy="287" r="4" fill="#fff"/><circle cx="198" cy="287" r="4" fill="#fff"/>
     <path d="M82 262q28-18 58-4M160 258q30-14 58 4" stroke="${INK}" stroke-width="5" fill="none" stroke-linecap="round"/>
     <path d="M94 332h112v16H94z" fill="${INK}"/><path d="M104 340h92v60q-12-12-23 0t-23 0-23 0-23 0z" fill="${PAPER}"/>
     <path d="M116 356h68M116 368h68M116 380h40" stroke="${PINK}" stroke-width="5"/>
     <circle cx="230" cy="232" r="5" fill="${PINK}"/><circle cx="214" cy="232" r="5" fill="${YELLOW}"/>`,
    { bg: PAPER }
  );
}

/* ---------- 6. Buku tipografi ---------- */
{
  let grid = "";
  for (let i = 0; i <= 6; i++) grid += `M${24 + i * 42} 0v424`;
  for (let i = 0; i <= 10; i++) grid += `M0 ${2 + i * 42}h300`;
  save(
    "tipografi",
    `<path d="${grid}" stroke="${INK}" stroke-width=".7" opacity=".45"/>
     <circle cx="129" cy="275" r="105" fill="${RED}"/><circle cx="129" cy="275" r="46" fill="#ece6d8"/>
     <path d="M192 170h42v210h-42z" fill="${INK}"/>
     <path d="M192 338h84v42h-84z" fill="${INK}"/>
     <path d="M24 170h84v21H24z" fill="${BLUE}" ${M}/>`,
    { bg: "#ece6d8" }
  );
}

/* ---------- 7. Antologi cerpen: kaset ---------- */
{
  const reel = (x) => {
    const teeth = Array.from({ length: 6 }, (_, i) => `<path d="M-3-17h6v8h-6z" transform="rotate(${i * 60})" fill="${PAPER}"/>`).join("");
    return `<g transform="translate(${x} 292)"><circle r="21" fill="${INK}"/>${teeth}<circle r="7" fill="${PAPER}"/></g>`;
  };
  save(
    "cerpen",
    `${halftone((x, y) => (y > 150 ? (y - 150) / 420 : 0), { color: RED, cell: 6 })}
     <g transform="rotate(-9 150 290)">
     <rect x="38" y="212" width="224" height="146" rx="10" fill="${INK}"/>
     <rect x="50" y="224" width="200" height="98" rx="4" fill="${PINK}"/>
     <path d="M50 238h200v10H50z" fill="${YELLOW}"/><path d="M50 252h200v5H50z" fill="${PAPER}"/>
     <rect x="84" y="266" width="132" height="50" rx="25" fill="${PAPER}"/>${reel(112)}${reel(188)}
     <path d="M136 278h28v28h-28z" fill="${INK}"/>
     <path d="M84 358l10-24h112l10 24z" fill="#3a3733"/><circle cx="104" cy="348" r="4" fill="${PAPER}"/><circle cx="196" cy="348" r="4" fill="${PAPER}"/></g>
     <path d="M214 352c40 20 60 44 38 60s-60-14-86-4-40 16-60 16" fill="none" stroke="#5a2a18" stroke-width="5"/>`,
    { bg: YELLOW }
  );
}

/* ---------- 8. Totebag (latar bening) ---------- */
save(
  "totebag",
  `<path d="M96 150C96 40 204 40 204 150" fill="none" stroke="#cfc3a6" stroke-width="15"/>
   <path d="M112 150C112 62 188 62 188 150" fill="none" stroke="#b3a688" stroke-width="13"/>
   <path d="M42 142h216l16 258q-124 14-248 0z" fill="#ece2c9"/>
   <path d="M42 142h216l1 16H41z" fill="#d6caac"/>
   <path d="M58 160q-8 120-12 238M242 160q8 120 12 238" stroke="#cdbf9f" stroke-width="3" fill="none"/>
   <g transform="translate(150 282) rotate(-6)"><path d="M-66-66L0-52l66-14v112L0 60l-66-14z" fill="${BLUE}"/><path d="M-60-58L0-45v98l-60-13zM60-58L0-45v98l60-13z" fill="${PAPER}"/>
   <path d="M-50-40l40 8M-50-26l40 8M-50-12l26 5M50-40l-40 8M50-26l-40 8" stroke="${INK}" stroke-width="5"/><circle cx="28" cy="16" r="15" fill="${PINK}"/><path d="M-3-52h6v106h-6z" fill="${INK}"/></g>
   <path d="M70 372q30-6 60 0" stroke="#cdbf9f" stroke-width="4" fill="none"/>`
);

/* ---------- 9. Stiker (latar bening) ---------- */
save(
  "stiker",
  `<g transform="rotate(-10 100 130)"><rect x="24" y="66" width="150" height="112" rx="12" fill="#fff"/><rect x="33" y="75" width="132" height="94" rx="6" fill="${YELLOW}"/><path d="M62 146l37-58 37 58z" fill="${INK}"/><path d="M96 106h6v20h-6zM96 131h6v6h-6z" fill="${YELLOW}"/></g>
   <g transform="rotate(12 206 210)"><circle cx="206" cy="210" r="74" fill="#fff"/><circle cx="206" cy="210" r="65" fill="${PINK}"/><path d="M174 180h64v60h-64z" fill="${PAPER}"/><path d="M184 194h44M184 206h44M184 218h28" stroke="${INK}" stroke-width="6"/><path d="M160 252l92-84" stroke="${INK}" stroke-width="9"/></g>
   <g transform="rotate(-4 110 320)"><rect x="20" y="256" width="178" height="112" rx="56" fill="#fff"/><rect x="29" y="265" width="160" height="94" rx="47" fill="${BLUE}"/><circle cx="78" cy="298" r="13" fill="none" stroke="${PAPER}" stroke-width="7"/><circle cx="78" cy="328" r="13" fill="none" stroke="${PAPER}" stroke-width="7"/><path d="M89 304l66 26M89 322l66-26" stroke="${PAPER}" stroke-width="8" stroke-linecap="round"/></g>`
);

/* ---------- 10. Pintu rumah orang ---------- */
{
  const door = (x, y, w, h, c, trim, kind) => {
    const inner =
      kind === "kaca"
        ? `<path d="M${x + 8} ${y + 10}h${w - 16}v${h * 0.4}h-${w - 16}z" fill="${YELLOW}"/><path d="M${x + w / 2} ${y + 10}v${h * 0.4}M${x + 8} ${y + 10 + h * 0.2}h${w - 16}" stroke="${trim}" stroke-width="3"/>`
        : kind === "krepyak"
          ? Array.from({ length: 12 }, (_, i) => `<path d="M${x + 7} ${y + 12 + i * ((h - 24) / 12)}h${w / 2 - 11}M${x + w / 2 + 4} ${y + 12 + i * ((h - 24) / 12)}h${w / 2 - 11}" stroke="${trim}" stroke-width="3"/>`).join("") + `<path d="M${x + w / 2} ${y}v${h}" stroke="${trim}" stroke-width="3"/>`
          : `<path d="M${x + 9} ${y + 12}h${w - 18}v${h * 0.34}h-${w - 18}zM${x + 9} ${y + h * 0.5}h${w - 18}v${h * 0.4}h-${w - 18}z" fill="none" stroke="${trim}" stroke-width="3"/>`;
    return `<rect x="${x - 6}" y="${y - 6}" width="${w + 12}" height="${h + 6}" fill="${trim}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>${inner}<circle cx="${x + w - 9}" cy="${y + h * 0.54}" r="3.4" fill="${INK}"/>`;
  };
  save(
    "pintu",
    `<path d="M0 392h300v32H0z" fill="${INK}"/>
     ${door(24, 222, 70, 170, BLUE, PAPER, "krepyak")}${door(118, 196, 70, 196, PINK, INK, "panel")}${door(212, 236, 64, 156, PAPER, GREEN, "kaca")}
     <path d="M196 392v-24h-8v-6h22v6h-8v24z" fill="${RED}"/><path d="M190 362c-10-22 2-34 9-20 6-16 22-4 8 20z" fill="${GREEN}"/>
     <path d="M104 392c-2-12 4-18 10-18s10 6 8 18z" fill="${YELLOW}"/>`,
    { bg: "#f08c2e" }
  );
}

/* ---------- 11. Resep anak kos ---------- */
save(
  "kompor",
  `<path d="M0 300h300v124H0z" fill="${GREEN}"/>
   <g ${M}><path d="M96 170c-16-22 14-30 0-54M150 166c-16-22 14-32 0-56M204 170c-16-22 14-30 0-54" fill="none" stroke="${PINK}" stroke-width="9" stroke-linecap="round"/></g>
   <path d="M62 206h176v66c0 20-14 32-34 32H96c-20 0-34-12-34-32z" fill="${RED}"/><path d="M62 206h176v20H62z" fill="${INK}"/>
   <path d="M34 214h28v14H34zM238 214h28v14h-28z" fill="${INK}"/>
   <path d="M78 206c4-30 24-10 30-24s26 8 34-6 24 6 34-4 32 4 46 34z" fill="${YELLOW}"/>
   <path d="M84 204c14-22 26 10 40-8s26 12 40-6 26 14 52 12" fill="none" stroke="#c98a12" stroke-width="4"/>
   <circle cx="170" cy="190" r="15" fill="#fff"/><circle cx="170" cy="190" r="7" fill="#f08c2e"/>
   <path d="M86 304h128l10 14H76z" fill="${INK}"/><path d="M48 318h204v68H48z" fill="${PAPER}"/><path d="M48 318h204v10H48z" fill="#d9cfb8"/>
   <circle cx="150" cy="358" r="17" fill="${INK}"/><path d="M147 344h6v14h-6z" fill="${PAPER}"/><path d="M62 386h22v12H62zM216 386h22v12h-22z" fill="${INK}"/>`,
  { bg: "#fbd9e4" }
);

/* ---------- 12. Kucing pasar ---------- */
save(
  "kucing",
  `${halftone((x, y) => 0.1 + Math.max(0, (y - 190) / 460), { color: PINK, cell: 7 })}
   <path d="M0 384h300v40H0z" fill="${BLUE}"/>
   <path d="M66 388c-14-76 8-128 62-138h44c54 10 76 62 62 138z" fill="${INK}"/>
   <path d="M88 178l-6-58 44 30h48l44-30-6 58c18 48-10 92-62 92s-80-44-62-92z" fill="${INK}"/>
   <path d="M92 134l6 26 18-12zM208 134l-6 26-18-12z" fill="${PINK}"/>
   <ellipse cx="121" cy="198" rx="17" ry="19" fill="${YELLOW}"/><ellipse cx="179" cy="198" rx="17" ry="19" fill="${YELLOW}"/>
   <ellipse cx="123" cy="199" rx="5" ry="16" fill="${INK}"/><ellipse cx="177" cy="199" rx="5" ry="16" fill="${INK}"/>
   <path d="M143 224h14l-7 9z" fill="${PINK}"/><path d="M150 233v7m0 0q-9 9-17 2m17-2q9 9 17 2" stroke="${PAPER}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
   <path d="M104 226l-44-8M104 234l-44 6M196 226l44-8M196 234l44 6" stroke="${PAPER}" stroke-width="2.2"/>
   <path d="M234 384c46-6 50-60 24-84" fill="none" stroke="${INK}" stroke-width="17" stroke-linecap="round"/>
   <path d="M120 300h60l10 88h-80z" fill="${PAPER}"/><path d="M126 296h48v14h-48z" fill="${RED}"/>
   <path d="M118 340c24-12 40 12 66 0" stroke="${BLUE}" stroke-width="6" fill="none"/><circle cx="170" cy="332" r="2.4" fill="${INK}"/>`,
  { bg: PAPER }
);

/* ---------- 13. Angkot terakhir ---------- */
{
  const lights = Array.from({ length: 26 }, () => `<rect x="${f(rnd() * 290)}" y="${f(150 + rnd() * 90)}" width="5" height="7" fill="${YELLOW}" opacity="${f(0.4 + rnd() * 0.6)}"/>`).join("");
  save(
    "angkot",
    `<circle cx="238" cy="150" r="28" fill="${PAPER}"/>
     <path d="M0 250V170h34v-30h40v52h32v-30h46v60h36v-44h44v30h68v42z" fill="#123a35"/>${lights}
     <path d="M0 250h300v174H0z" fill="${INK}"/>
     <path d="M20 392h60M110 392h60M200 392h60" stroke="${YELLOW}" stroke-width="7"/>
     <path d="M34 352V262c0-22 10-34 32-34h148c20 0 28 10 36 30l16 40c8 4 12 10 12 20v34z" fill="${GREEN}"/>
     <path d="M34 318h244v14H34z" fill="${YELLOW}"/>
     <path d="M48 290v-26c0-14 6-20 18-20h34v46zM108 244h52v46h-52zM168 244h42c12 0 16 6 22 18l12 28h-76z" fill="#ffe9a6"/>
     <path d="M66 290c0-22 24-22 24 0zM122 290c0-24 26-24 26 0z" fill="${INK}"/><circle cx="78" cy="264" r="8" fill="${INK}"/><circle cx="135" cy="262" r="8" fill="${INK}"/><path d="M190 290c0-22 24-22 24 0z" fill="${INK}"/><circle cx="202" cy="265" r="8" fill="${INK}"/>
     <circle cx="88" cy="354" r="24" fill="#2b2926"/><circle cx="88" cy="354" r="10" fill="${PAPER}"/><circle cx="226" cy="354" r="24" fill="#2b2926"/><circle cx="226" cy="354" r="10" fill="${PAPER}"/>
     <path d="M278 312l22-10v44l-22-10z" fill="${YELLOW}" opacity=".7"/><rect x="268" y="312" width="10" height="16" fill="${PAPER}"/>
     <path d="M96 214h72v16H96z" fill="${PINK}"/>`,
    { bg: "#e8542f" }
  );
}

/* ---------- 14. Tangan melipat, untuk zine panduan ---------- */
save(
  "lipat",
  `<path d="M36 250l114-46 114 46-114 50z" fill="${PAPER}"/><path d="M36 250l114 50v60L36 306z" fill="${YELLOW}"/><path d="M264 250l-114 50v60l114-54z" fill="${RED}"/>
   <path d="M150 204v96" stroke="${INK}" stroke-width="3" stroke-dasharray="7 6"/>
   <path d="M36 250l114-46 114 46" fill="none" stroke="${INK}" stroke-width="3"/>
   <path d="M74 178c-6-34 22-58 52-52" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M116 110l16 17-20 12" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`
);
save(
  "gunting",
  `<path d="M0 212h300" stroke="${INK}" stroke-width="4" stroke-dasharray="14 10"/>
   <g transform="translate(118 212) rotate(-17)"><path d="M-40-7L164-3l-8 11L-40 7z" fill="#c9ced3"/><circle cx="-62" cy="16" r="27" fill="none" stroke="${RED}" stroke-width="17"/></g>
   <g transform="translate(118 212) rotate(17)"><path d="M-40 7L164 3l-8-11L-40-7z" fill="#e6e9ec"/><circle cx="-62" cy="-16" r="27" fill="none" stroke="${RED}" stroke-width="17"/></g><circle cx="118" cy="212" r="7" fill="${INK}"/>`
);

/* ---------- 15. Tambal ban ---------- */
{
  const tyre = (x, y, r, rim = PAPER) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x}" cy="${y}" r="${f(r * 0.8)}" fill="none" stroke="#4a453d" stroke-width="3" stroke-dasharray="7 6"/><circle cx="${x}" cy="${y}" r="${f(r * 0.52)}" fill="${rim}"/><circle cx="${x}" cy="${y}" r="${f(r * 0.13)}" fill="${INK}"/>`;
  save(
    "tambal",
    `<path d="M0 372h300v52H0z" fill="${BLUE}"/>
     ${halftone((x, y) => (y < 372 ? (y - 160) / 420 : 0), { color: RED, cell: 6.4, y0: 160, y1: 372 })}
     <path d="M206 128h10v250h-10z" fill="${INK}"/><rect x="156" y="140" width="112" height="60" fill="${RED}"/><rect x="163" y="147" width="98" height="46" fill="none" stroke="${PAPER}" stroke-width="4"/>
     <path d="M176 170h44M176 181h28" stroke="${PAPER}" stroke-width="6"/><path d="M228 158l22 12-22 12z" fill="${YELLOW}"/>
     ${tyre(86, 312, 66)}${tyre(178, 334, 44, PINK)}${tyre(86, 312, 14, YELLOW)}
     <path d="M222 326h58c10 0 16 8 16 18s-6 18-16 18h-58c-10 0-16-8-16-18s6-18 16-18z" fill="${GREEN}"/><path d="M226 362h10v14h-10zM268 362h10v14h-10z" fill="${INK}"/><circle cx="252" cy="318" r="10" fill="${PAPER}" stroke="${INK}" stroke-width="4"/>
     <path d="M208 344c-30 4-20 34-52 30s-30-20-58-10" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
    { bg: YELLOW }
  );
}

/* ---------- 16. Hujan jam tiga ---------- */
{
  const rain = Array.from({ length: 74 }, () => {
    const x = rnd() * 330;
    const y = 132 + rnd() * 262;
    const l = 14 + rnd() * 20;
    return `M${f(x)} ${f(y)}l${f(-l * 0.28)} ${f(l)}`;
  }).join("");
  save(
    "hujan",
    `<path d="${rain}" stroke="${BLUE}" stroke-width="3" stroke-linecap="round"/>
     <path d="M0 386h300v38H0z" fill="${BLUE}"/><ellipse cx="150" cy="392" rx="116" ry="11" fill="#8cc7e8" opacity=".6"/>
     <path d="M34 268C40 190 96 158 150 158s110 32 116 110c-12-14-30-14-39 0-10-14-28-14-38 0-10-14-29-14-39 0-10-14-29-14-39 0-10-14-28-14-38 0-9-14-27-14-39 0z" fill="${PINK}"/>
     <path d="M111 268c0-52 14-90 39-110 25 20 39 58 39 110-10-14-29-14-39 0-10-14-29-14-39 0z" fill="${YELLOW}"/>
     <path d="M150 144v212c0 26-34 26-34 2" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>
     <path d="M196 392v-44c0-16 8-24 20-24s20 8 20 24v44z" fill="${INK}"/><circle cx="216" cy="308" r="15" fill="${INK}"/><path d="M196 344h40v10h-40z" fill="${RED}"/>`,
    { bg: "#8cc7e8" }
  );
}

/* ---------- 17. Kipas angin ---------- */
{
  const blades = [0, 1, 2]
    .map((i) => `<path d="M0 0C-52-18-60-78-14-92 30-98 34-40 0 0z" fill="${[YELLOW, PINK, "#8cc7e8"][i]}" transform="rotate(${i * 120})"/>`)
    .join("");
  const cage = Array.from({ length: 24 }, (_, i) => `<path d="M0-26V-112" transform="rotate(${i * 15})"/>`).join("");
  save(
    "kipas",
    `${halftone((x, y) => (Math.hypot(x - 150, y - 246) < 140 ? 0.5 - Math.hypot(x - 150, y - 246) / 320 : 0), { color: BLUE, cell: 7 }).replace(M, "")}
     <path d="M140 350h20v48h-20z" fill="${PAPER}"/><path d="M84 396h132c8 0 12 6 12 14v14H72v-14c0-8 4-14 12-14z" fill="${RED}"/>
     <g transform="translate(150 246)">${blades}<g stroke="${PAPER}" stroke-width="2.4" opacity=".85">${cage}</g><circle r="113" fill="none" stroke="${PAPER}" stroke-width="7"/><circle r="72" fill="none" stroke="${PAPER}" stroke-width="2.4"/><circle r="24" fill="${RED}"/><circle r="9" fill="${PAPER}"/></g>`,
    { bg: INK }
  );
}

/* ---------- 18. Halte yang dihapus ---------- */
save(
  "halte",
  `<circle cx="76" cy="206" r="54" fill="${YELLOW}"/>
   ${halftone((x, y) => (y - 150) / 360, { color: INK, cell: 6, y0: 170, y1: 366 })}
   <path d="M0 366h300v58H0z" fill="${INK}"/><path d="M0 396h46M78 396h46M156 396h46M234 396h46" stroke="${PAPER}" stroke-width="6"/>
   <path d="M44 196h196l14 22H30z" fill="${RED}"/><path d="M58 218h9v148h-9zM218 218h9v148h-9z" fill="${PAPER}"/>
   <path d="M67 236h151v74H67z" fill="#8cc7e8" opacity=".85"/><path d="M96 310l58-74h24l-58 74z" fill="#fff" opacity=".5"/>
   <path d="M76 324h134v11H76zM88 335h8v31h-8zM190 335h8v31h-8z" fill="${PINK}"/>
   <path d="M264 176h7v190h-7z" fill="${PAPER}"/><circle cx="267" cy="172" r="25" fill="none" stroke="${PAPER}" stroke-width="5" stroke-dasharray="9 7"/>`,
  { bg: GREEN }
);

/* ---------- 19. Tanaman kaleng cat ---------- */
{
  const can = (x, y, w, h, c, label) =>
    `<path d="M${x} ${y}h${w}v${h}q-${w / 2} 12-${w} 0z" fill="${c}"/><ellipse cx="${x + w / 2}" cy="${y}" rx="${w / 2}" ry="8" fill="#5a3a22"/><path d="M${x} ${y + h * 0.3}q${w / 2} 11 ${w} 0v${h * 0.4}q-${w / 2} 11-${w} 0z" fill="${label}"/>`;
  const leaf = (x, y, r, s, c) => `<path d="M0 0C-26-22-22-66 0-88 22-66 26-22 0 0z" transform="translate(${x} ${y}) rotate(${r}) scale(${s})" fill="${c}"/>`;
  save(
    "kaleng",
    `<path d="M0 372h300v52H0z" fill="${RED}"/><path d="M0 372h300v8H0z" fill="${INK}"/>
     ${[-52, -18, 20, 54].map((r, i) => leaf(74, 292, r, 1.12, i % 2 ? GREEN : "#2f8f57")).join("")}
     <path d="M158 300c-6-60 10-90 0-150" stroke="${GREEN}" stroke-width="7" fill="none"/>${[[156, 262, -70], [160, 244, 66], [160, 214, -62], [162, 196, 58], [158, 166, -34], [158, 164, 30]].map(([x, y, r]) => leaf(x, y, r, 0.62, GREEN)).join("")}
     ${[-64, -36, -8, 22, 50, 72].map((r) => `<path d="M0 0C-5-30-5-60 0-92 5-60 5-30 0 0z" transform="translate(236 306) rotate(${r})" fill="${GREEN}"/>`).join("")}
     <circle cx="214" cy="226" r="11" fill="${PINK}"/><circle cx="252" cy="222" r="9" fill="${PINK}"/><circle cx="238" cy="206" r="10" fill="${YELLOW}"/>
     ${can(36, 290, 76, 78, BLUE, PAPER)}${can(126, 300, 64, 68, YELLOW, PINK)}${can(204, 304, 64, 64, PAPER, BLUE)}`,
    { bg: "#cfe3b4" }
  );
}

/* ---------- 20. Layangan putus ---------- */
save(
  "layangan",
  `<circle cx="66" cy="330" r="62" fill="${YELLOW}"/>
   ${halftone((x, y) => (y - 210) / 420, { color: PINK, cell: 7, y0: 210 })}
   <path d="M0 390l42-22 30 14 46-32 38 26 52-36 40 28 52-20v76H0z" fill="${GREEN}"/>
   <g transform="rotate(16 184 214)"><path d="M184 132l66 78-66 100-66-100z" fill="${RED}"/><path d="M184 132l66 78h-66z" fill="${PAPER}"/><path d="M118 210h66v100z" fill="${BLUE}"/><path d="M184 132v178M118 210h132" stroke="${INK}" stroke-width="4"/></g>
   <path d="M158 308c-22 22 14 32-10 52s-44-6-54 18" fill="none" stroke="${INK}" stroke-width="4"/>
   <path d="M150 326l-16-10 2 19zM150 326l18 7-9-17zM140 360l-14-13-2 19zM140 360l18 4-6-17z" fill="${PINK}"/>
   <path d="M176 212C120 262 70 250 26 292" fill="none" stroke="${INK}" stroke-width="2" stroke-dasharray="3 6"/>`,
  { bg: "#b9a5e3" }
);

/* ---------- 21. Kamus klakson ---------- */
save(
  "klakson",
  `${halftone((x, y) => 0.62 - Math.hypot(x - 226, y - 262) / 260, { color: INK, cell: 6.4 })}
   <circle cx="70" cy="318" r="42" fill="${INK}"/><circle cx="58" cy="304" r="12" fill="#57514a"/>
   <path d="M98 296l34-18 26 44-34 20z" fill="${PAPER}"/><path d="M132 278c44-20 62-52 72-98l62 108c-46-10-80-10-108 34z" fill="${YELLOW}"/>
   <path d="M132 278c44-20 62-52 72-98l16 28c-14 40-38 66-78 88z" fill="#ffe27a"/>
   <ellipse cx="235" cy="234" rx="20" ry="62" transform="rotate(-30 235 234)" fill="${INK}"/><ellipse cx="237" cy="233" rx="12" ry="48" transform="rotate(-30 237 233)" fill="${PINK}"/>
   <path d="M262 176l24-22M280 214l20-4M240 148l6-22" stroke="${PAPER}" stroke-width="9" stroke-linecap="round"/>
   <path d="M0 388h300v36H0z" fill="${BLUE}"/>`,
  { bg: "#d93a22" }
);

/* ---------- 22. Jajanan yang hilang ---------- */
save(
  "jajanan",
  `<path d="M0 340h300v84H0z" fill="${BLUE}"/><path d="M0 340h300v9H0z" fill="${INK}"/>
   ${halftone((x, y) => (y < 340 ? (y - 130) / 400 : 0), { color: YELLOW, cell: 7, y0: 140, y1: 340 })}
   <path d="M50 262h64l-14 118H64z" fill="${PAPER}"/><path d="M58 262h10l6 118H64zM82 262h10l-2 118h-10z" fill="${RED}"/>
   <path d="M44 262c-14-26 6-44 20-38 2-24 38-24 40 0 16-6 32 14 16 38z" fill="#fff7dd"/><path d="M62 250c4-10 12-10 16 0M88 246c4-10 12-10 16 0" stroke="${YELLOW}" stroke-width="5" fill="none"/>
   <path d="M150 186c0-34 62-34 62 0v104h-62z" fill="${GREEN}"/><path d="M150 236h62v54h-62z" fill="${YELLOW}"/><path d="M176 290h11v62h-11z" fill="#e0b483"/><path d="M162 182c0-14 8-18 14-18" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".7"/>
   <circle cx="250" cy="356" r="34" fill="${PAPER}"/><circle cx="250" cy="356" r="24" fill="${RED}"/><circle cx="250" cy="356" r="13" fill="${PAPER}"/><circle cx="250" cy="356" r="5" fill="${INK}"/>`,
  { bg: PINK }
);

/* ---------- 23. Surat untuk tukang pos (buku) ---------- */
{
  const stamp = (x, y, r, c) =>
    `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M0 0h44v54H0z" fill="${PAPER}" stroke="${PAPER}" stroke-width="5" stroke-dasharray="5 4"/><path d="M6 6h32v42H6z" fill="${c}"/><circle cx="22" cy="24" r="9" fill="${YELLOW}"/></g>`;
  save(
    "pos",
    `<circle cx="226" cy="196" r="46" fill="${YELLOW}"/>${halftone((x, y) => (y - 190) / 330, { color: PINK, cell: 7, y0: 190 })}
     <path d="M0 376h300v48H0z" fill="${INK}"/><path d="M0 376h300v7H0z" fill="${YELLOW}"/>
     <path d="M96 300h22v80H96z" fill="${INK}"/>
     <path d="M36 246c0-52 74-52 74 0v70H36z" fill="#a92a18"/><path d="M73 207h92c36 0 43 20 43 39v70H110v-70c0-24-14-39-37-39z" fill="${RED}"/>
     <path d="M52 250h42v9H52z" fill="${INK}"/><path d="M150 214v-54h34v22h-24v32z" fill="${PAPER}"/>
     <g transform="rotate(-14 214 312)"><path d="M150 274h128v82H150z" fill="${PAPER}"/><path d="M150 274l64 46 64-46" fill="none" stroke="${INK}" stroke-width="4"/><path d="M150 356l48-46M278 356l-48-46" stroke="${INK}" stroke-width="3"/><circle cx="214" cy="322" r="11" fill="${RED}"/></g>
     ${stamp(24, 146, -9, GREEN)}`,
    { bg: "#24407c" }
  );
}

/* ---------- 24. Kitab sambal (buku) ---------- */
{
  const chili = (x, y, r, s, c) =>
    `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><path d="M0 0c26-10 40 6 44 34 4 30-6 60-30 84 6-34 2-52-8-74C-4 24-10 8 0 0z" fill="${c}"/><path d="M10 10c12 4 20 18 20 40" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".45"/><path d="M4 2C0-10 4-18 14-24" fill="none" stroke="#7fbf6a" stroke-width="7" stroke-linecap="round"/></g>`;
  save(
    "sambal",
    `<path d="M0 352h300v72H0z" fill="${YELLOW}"/><path d="M0 352h300v8H0z" fill="${INK}"/>
     ${halftone((x, y) => (y < 352 ? 0.5 - Math.hypot(x - 150, y - 300) / 330 : 0), { color: INK, cell: 6.4, y0: 130, y1: 352 })}
     ${chili(62, 196, -22, 0.95, RED)}${chili(118, 168, 6, 1.02, "#f2793a")}${chili(176, 186, 26, 0.9, RED)}
     <path d="M224 150l34 14-52 122-26-12z" fill="#8d8a80"/><path d="M224 150l34 14-6 15-34-14z" fill="#6f6c63"/>
     <path d="M36 280h228c0 66-46 100-114 100S36 346 36 280z" fill="#55524b"/><path d="M36 280h228c-1 14-4 26-8 36H44c-5-10-7-22-8-36z" fill="#6f6c63"/>
     <ellipse cx="150" cy="280" rx="114" ry="20" fill="#3b3934"/><ellipse cx="150" cy="284" rx="92" ry="13" fill="${RED}"/><circle cx="118" cy="282" r="4" fill="${YELLOW}"/><circle cx="160" cy="288" r="4" fill="${YELLOW}"/><circle cx="196" cy="281" r="4" fill="${YELLOW}"/>
     <path d="M112 374h76v14h-76z" fill="#3b3934"/>`,
    { bg: "#8f1d1a" }
  );
}

/* ---------- 25. Detektif becak (buku) ---------- */
{
  const wheel = (x, y, r) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${INK}" stroke-width="8"/>${Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 8; return `<path d="M${f(x - Math.cos(a) * r)} ${f(y - Math.sin(a) * r)}L${f(x + Math.cos(a) * r)} ${f(y + Math.sin(a) * r)}" stroke="${PAPER}" stroke-width="2"/>`; }).join("")}<circle cx="${x}" cy="${y}" r="7" fill="${YELLOW}"/>`;
  save(
    "becak",
    `<circle cx="238" cy="178" r="36" fill="${YELLOW}"/>${halftone((x, y) => (y - 200) / 420, { color: INK, cell: 7, y0: 200, y1: 372 })}
     <path d="M0 372h300v52H0z" fill="${INK}"/><path d="M20 396h50M110 396h50M200 396h50" stroke="${PAPER}" stroke-width="7"/>
     <path d="M188 304l40-86M204 232h46" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M196 214h38l6 12h-48z" fill="${INK}"/>
     <path d="M52 196c10-34 40-50 82-50 34 0 56 14 62 40l-16 12H52z" fill="${RED}"/><path d="M84 152c-10 12-16 26-18 46M128 146c-4 14-6 32-6 52M168 156c4 12 6 26 4 42" stroke="${YELLOW}" stroke-width="7" fill="none"/>
     <path d="M52 196h128v14H52z" fill="${INK}"/><path d="M44 262h144l-14 58H62z" fill="${BLUE}"/><path d="M44 262h144l-3 14H47z" fill="${PAPER}"/><path d="M58 210h8v54h-8zM170 210h8v54h-8z" fill="${INK}"/>
     <path d="M92 262c0-34 50-34 50 0z" fill="${INK}"/><circle cx="117" cy="228" r="17" fill="#e9b98f"/><path d="M90 222h54l-10-18h-34z" fill="${INK}"/><path d="M84 220h66v6H84z" fill="${INK}"/>
     ${wheel(82, 340, 34)}${wheel(240, 332, 40)}<path d="M174 312l66 20" stroke="${INK}" stroke-width="7"/>
     <circle cx="172" cy="246" r="19" fill="#cfeaf5" opacity=".85"/><circle cx="172" cy="246" r="19" fill="none" stroke="${YELLOW}" stroke-width="6"/><path d="M160 262l-14 18" stroke="${YELLOW}" stroke-width="8" stroke-linecap="round"/>`,
    { bg: "#1d8a86" }
  );
}

/* ---------- 26. Panggung belakang gudang (buku) ---------- */
{
  const speaker = (x, y, w, h) =>
    `<path d="M${x} ${y}h${w}v${h}h${-w}z" fill="${INK}"/><path d="M${x + 5} ${y + 5}h${w - 10}v${h - 10}h${10 - w}z" fill="#2a2723"/><circle cx="${x + w / 2}" cy="${y + h * 0.68}" r="${w * 0.34}" fill="#57514a"/><circle cx="${x + w / 2}" cy="${y + h * 0.68}" r="${w * 0.15}" fill="${INK}"/><circle cx="${x + w / 2}" cy="${y + h * 0.26}" r="${w * 0.2}" fill="#57514a"/><circle cx="${x + w / 2}" cy="${y + h * 0.26}" r="${w * 0.08}" fill="${INK}"/>`;
  save(
    "panggung",
    `<path d="M20 132L0 372h120zM280 132l20 240H180z" fill="${PINK}" opacity=".55"/><path d="M150 132L64 372h172z" fill="${YELLOW}" opacity=".5"/>
     ${halftone((x, y) => (y - 170) / 380, { color: BLUE, cell: 7, y0: 170, y1: 340 })}
     <path d="M0 340h300v84H0z" fill="${RED}"/><path d="M0 340h300v8H0z" fill="${INK}"/><path d="M0 376h300M0 402h300" stroke="${INK}" stroke-width="3" opacity=".5"/>
     ${speaker(14, 216, 72, 128)}${speaker(222, 232, 64, 112)}
     <path d="M150 238v108M120 350h60" stroke="${PAPER}" stroke-width="7" stroke-linecap="round"/><path d="M150 240l-26-20" stroke="${PAPER}" stroke-width="6"/>
     <g transform="rotate(-38 118 212)"><path d="M108 212h22l-5 46h-12z" fill="${PAPER}"/><circle cx="119" cy="202" r="19" fill="#b9b4a7"/><path d="M101 202h36M104 192h30M104 212h30M112 185v34M126 185v34" stroke="${INK}" stroke-width="2.5"/></g>
     <path d="M150 350c-30 30 40 34 10 58-24 18-70 4-96 22" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
    { bg: "#35245e" }
  );
}
