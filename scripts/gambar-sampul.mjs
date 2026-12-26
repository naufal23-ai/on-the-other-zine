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
