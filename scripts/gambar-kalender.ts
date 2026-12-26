/**
 * Membuat gambar contoh Kalender Diorama (public/art/laut-*.svg) dan Kalender
 * Kartu Cincin (public/art/kursi-*.svg). Jalankan lagi setiap kali bentuk
 * jendela di src/lib/diorama.ts berubah:
 *
 *   node scripts/gambar-kalender.ts
 */
import { writeFileSync } from "node:fs";
import { DIORAMA_ASPECT, DIORAMA_CARDS, WINDOW, dioramaHole, overhang, seabed } from "../src/lib/diorama.ts";

const n = (v: number) => String(Math.round(v * 10) / 10);
const save = (name: string, w: number, h: number, body: string) =>
  writeFileSync(
    `public/art/${name}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w * 2}" height="${h * 2}">${body}</svg>\n`
  );

/* ------------------------------------------------------------- dasar laut */

const W = 850;
const H = W / DIORAMA_ASPECT;
const px = (x: number) => (x / 100) * W;
const py = (y: number) => (y / 100) * H;

/** Acak yang selalu sama untuk benih yang sama. */
function dice(seed: number) {
  let s = seed * 7919 + 13;
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

// Depan gelap, belakang makin terang: airnya makin dalam ke belakang.
const DEEP = ["#0b2447", "#0f2f57", "#123c66", "#164a74", "#1a5880", "#1f678b", "#257694", "#2c859c", "#3594a3", "#41a3a9", "#50b1af", "#63bfb5", "#79ccbc"];
const CORAL = ["#ff4f9a", "#ffd02e", "#ff7a3d", "#f6f1e4", "#d93a22"];

const flower = (x: number, y: number, r: number, color: string) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2;
    return `<circle cx="${n(x + Math.cos(a) * r * 0.62)}" cy="${n(y + Math.sin(a) * r * 0.62)}" r="${n(r * 0.42)}" fill="${color}"/>`;
  }).join("") + `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.34)}" fill="#0b2447"/>`;

const fish = (x: number, y: number, s: number, color: string, stripe: string, left = false) =>
  `<g transform="translate(${n(x)} ${n(y)}) scale(${left ? -s : s} ${s})"><path d="M-26 0Q-4 -22 24 0Q-4 22 -26 0Z" fill="${color}"/><path d="M-22 0L-42 -14V14Z" fill="${color}"/><path d="M-6 -14Q0 0 -6 14L2 13Q8 0 2 -13Z" fill="${stripe}"/><circle cx="14" cy="-3" r="3" fill="#0b2447"/></g>`;

/** Karang bercabang yang berdiri di (x, y). */
function branch(x: number, y: number, size: number, color: string): string {
  const arm = (x1: number, y1: number, angle: number, length: number, depth: number): string => {
    const [x2, y2] = [x1 + Math.sin(angle) * length, y1 - Math.cos(angle) * length];
    const line = `<path d="M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}" stroke="${color}" stroke-width="${n(size * 0.05 * (depth + 1))}" stroke-linecap="round"/>`;
    return depth === 0 ? line : line + arm(x2, y2, angle - 0.5, length * 0.7, depth - 1) + arm(x2, y2, angle + 0.42, length * 0.74, depth - 1);
  };
  return arm(x, y, 0, size * 0.4, 3);
}

function reef(index: number): string {
  const roll = dice(index + 3);
  const color = DEEP[index];
  const [x0, x1] = [WINDOW.left, WINDOW.right];
  const xs = Array.from({ length: 89 }, (_, i) => x0 + i);
  const top = (x: number) => WINDOW.bottom - seabed(index, x);
  // Siluetnya dilebihkan sedikit melewati garis potong jendela supaya tidak ada tepi pucat.
  const spill = 0.9;
  const floor = `<path d="M${n(px(x0 - spill))} ${n(py(WINDOW.bottom + spill))}${xs
    .map((x) => `L${n(px(x))} ${n(py(top(x) - spill))}`)
    .join("")}L${n(px(x1 + spill))} ${n(py(WINDOW.bottom + spill))}Z" fill="${color}"/>`;

  let detail = "";
  // Tekstur pasir: titik kecil yang makin rapat ke bawah.
  for (let i = 0; i < 190; i++) {
    const x = x0 + 1 + roll() * (x1 - x0 - 2);
    const depth = seabed(index, x);
    const y = WINDOW.bottom - roll() ** 1.6 * (depth - 1.2);
    if (depth < 2) continue;
    detail += `<circle cx="${n(px(x))}" cy="${n(py(y))}" r="${n(1.2 + roll() * 2.2)}" fill="${index < 6 ? "#ffffff" : "#0b2447"}" opacity="${n(0.12 + roll() * 0.2)}"/>`;
  }
  // Penghuni karang, hanya di bagian siluet yang cukup tinggi.
  let placed = 0;
  const taken: Array<[number, number, number]> = [];
  for (let tries = 0; tries < 400 && placed < 13; tries++) {
    const x = x0 + 4 + roll() * (x1 - x0 - 8);
    const size = 11 + roll() * 12;
    const room = Math.min(...[-1.8, 0, 1.8].map((d) => seabed(index, x + d)));
    const high = room - (size / H) * 100 - 0.9;
    if (high < 1.6) continue;
    const y = WINDOW.bottom - (1.4 + roll() * (high - 1.4));
    const [cx, cy] = [px(x), py(y)];
    if (taken.some(([a, b, r]) => Math.hypot(a - cx, b - cy) < r + size + 6)) continue;
    taken.push([cx, cy, size]);
    const tint = CORAL[(placed + index) % CORAL.length];
    const kind = (placed + index) % 4;
    if (kind === 0) detail += flower(cx, cy, size, tint);
    else if (kind === 1) detail += branch(cx, cy + size * 0.8, size * 1.5, tint);
    else if (kind === 2) detail += `<path d="M${n(cx - size)} ${n(cy + size * 0.6)}A${n(size)} ${n(size)} 0 0 1 ${n(cx + size)} ${n(cy + size * 0.6)}Z" fill="${tint}"/>${[-0.5, 0, 0.5].map((d) => `<path d="M${n(cx + d * size)} ${n(cy + size * 0.5)}V${n(cy - size * (0.24 - Math.abs(d) * 0.3))}" stroke="${color}" stroke-width="2.4"/>`).join("")}`;
    else detail += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(size * 0.7)}" fill="none" stroke="${tint}" stroke-width="4"/><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(size * 0.28)}" fill="${tint}"/>`;
    placed++;
  }
  // Menara dan tebing besar ditemani ikan yang lewat di depannya.
  const peak = xs.filter((x) => x > 13 && x < 87).reduce((a, b) => (seabed(index, b) > seabed(index, a) ? b : a), 50);
  if (index >= 6 && seabed(index, peak) > 22) {
    const y = py(top(peak) + 9);
    const at = Math.min(82, Math.max(18, peak));
    if (seabed(index, at - 4) > 14 && seabed(index, at + 4) > 14) {
      detail += fish(px(at), y, 0.95, CORAL[index % 3], "#f6f1e4", index % 2 === 0);
    }
  }

  let roof = "";
  if (overhang(index, 58) > 3) {
    const hung = xs.filter((x) => x > 30 && x < 86 && overhang(index, x) > 0.6);
    const [a, b] = [hung[0], hung[hung.length - 1]];
    const line = (k: number) => hung.map((x) => `${n(px(x))} ${n(py(WINDOW.top + overhang(index, x) * k + (k === 1 ? spill : 0)))}`);
    roof =
      `<path d="M${n(px(a - 1))} ${n(py(WINDOW.top - spill))}L${line(1).join("L")}L${n(px(b + 1))} ${n(py(WINDOW.top - spill))}Z" fill="#d93a22"/>` +
      `<path d="M${n(px(a - 1))} ${n(py(WINDOW.top - spill))}L${line(0.45).join("L")}L${n(px(b + 1))} ${n(py(WINDOW.top - spill))}Z" fill="#ffd02e"/>` +
      `<path d="M${line(0.72).join("L")}" fill="none" stroke="#f6f1e4" stroke-width="5"/>`;
  }
  return floor + detail + roof;
}

for (let i = 0; i < DIORAMA_CARDS; i++) {
  if (!dioramaHole(i)) throw new Error(`kartu ${i + 1} tidak berlubang`);
  // Isi jendela diberi warna air pucat: bleed untuk potongannya, lalu dibuang.
  const [wx, wy, ww, wh] = [px(WINDOW.left), py(WINDOW.top), px(WINDOW.right - WINDOW.left), py(WINDOW.bottom - WINDOW.top)];
  // Gambarnya berhenti tepat di tepi jendela yang sudutnya membulat; di luar itu bingkai kartu.
  const frame = `<clipPath id="j"><rect x="${n(wx)}" y="${n(wy)}" width="${n(ww)}" height="${n(wh)}" rx="20.4"/></clipPath>`;
  const water = `<rect x="${n(px(WINDOW.left))}" y="${n(py(WINDOW.top))}" width="${n(px(WINDOW.right - WINDOW.left))}" height="${n(py(WINDOW.bottom - WINDOW.top))}" fill="#d8efe9"/>`;
  save(`laut-${i + 1}`, W, Math.round(H), `${frame}<g clip-path="url(#j)">${water}${reef(i)}</g>`);
}

/* ------------------------------------------------------------ dua belas kursi */

const B = "#1d4fb8";
const L = "#dfe3df";
const P = "#f6f1e4";
const line = (d: string, width = 9, extra = "") =>
  `<path d="${d}" fill="none" stroke="${B}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const fill = (d: string, color = B) => `<path d="${d}" fill="${color}"/>`;
const slats = (x1: number, x2: number, ys: number[], width = 9) => ys.map((y) => line(`M${x1} ${y}H${x2}`, width)).join("");
const shade = `<ellipse cx="200" cy="346" rx="128" ry="11" fill="${B}" opacity=".16"/>`;

const CHAIRS: string[] = [
  // 1. Kursi plastik warung
  fill("M128 74Q200 56 272 74L282 206H118Z") +
    [152, 176, 200, 224, 248].map((x) => line(`M${x} 96V176`, 7, 'style="stroke:#dfe3df"')).join("") +
    fill("M104 200H296L288 232H112Z") +
    line("M124 232L104 342M276 232L296 342", 15) + line("M150 232L144 330M250 232L256 330", 10) +
    line("M118 206Q92 150 128 132M282 206Q308 150 272 132", 10),
  // 2. Bangku panjang warung
  fill("M52 208H348V234H52Z") + line("M84 234L66 342M316 234L334 342", 15) + line("M112 234L122 342M288 234L278 342", 11) + line("M80 300H320", 9) +
    fill("M150 160H188V204H150Z") + line("M188 170Q208 170 208 184T188 196", 7) + line("M160 148Q154 138 162 130T160 112M176 148Q170 138 178 130T176 112", 5),
  // 3. Kursi goyang
  line("M140 70L124 236M252 70L268 236", 13) + slats(140, 254, [82], 15) + [164, 188, 212, 234].map((x) => line(`M${x} 90L${x + (x - 196) * 0.12} 222`, 7)).join("") +
    fill("M106 222H288L280 248H112Z") + line("M124 248L112 322M268 248L284 322", 12) + line("M64 306Q200 372 336 306", 14) + line("M112 176H92V222M280 176H306V222", 10),
  // 4. Sofa
  fill("M92 118Q92 96 116 96H284Q308 96 308 118V230H92Z") + line("M200 104V214", 5, `style="stroke:${L}"`) +
    fill("M58 178Q58 156 80 156T102 178V224H298V178Q298 156 320 156T342 178V304H58Z") + line("M104 230H296", 6, `style="stroke:${L}"`) + line("M84 306V338M316 306V338", 14) +
    [146, 254].map((x) => `<circle cx="${x}" cy="160" r="6" fill="${L}"/>`).join(""),
  // 5. Kursi teras anyaman tali
  `<ellipse cx="200" cy="148" rx="104" ry="86" fill="none" stroke="${B}" stroke-width="12"/>` +
    Array.from({ length: 13 }, (_, i) => line(`M200 226L${n(200 + 100 * Math.cos(Math.PI + (i / 12) * Math.PI))} ${n(148 + 82 * Math.sin(Math.PI + (i / 12) * Math.PI))}`, 4)).join("") +
    `<ellipse cx="200" cy="232" rx="98" ry="28" fill="${B}"/><ellipse cx="200" cy="228" rx="70" ry="16" fill="${L}"/>` + line("M132 250L104 342M268 250L296 342M176 260L164 336M224 260L236 336", 10),
  // 6. Kursi bar
  fill("M138 92H262Q272 92 272 104V124H128V104Q128 92 138 92Z") + line("M150 124L118 342M250 124L282 342", 13) + line("M182 124L176 330M218 124L224 330", 9) + line("M134 238H266M128 286H272", 9),
  // 7. Bangku taman
  slats(62, 338, [112, 142, 172], 17) + fill("M50 214H350V238H50Z") + line("M88 98V224M312 98V224", 11) + line("M88 238Q70 290 92 342M312 238Q330 290 308 342", 13) + line("M50 214Q32 192 54 182H88M350 214Q368 192 346 182H312", 9),
  // 8. Kursi sekolah
  fill("M132 78H258L254 142H136Z") + line("M138 74L118 224M252 74L272 224", 10) + fill("M100 214H290V238H100Z") + line("M112 238V342M278 238V342", 11) + line("M112 296H278", 8) + fill("M262 158H362V176H262Z") + line("M336 176L282 220", 9),
  // 9. Kursi pantai
  line("M92 96L304 320M308 96L96 320", 13) + fill("M96 84L122 66Q196 206 306 214L298 244Q160 232 96 84Z") +
    [[128, 122], [160, 168], [204, 204]].map(([x, y]) => line(`M${x - 14} ${y + 14}L${x + 14} ${y - 16}`, 10, `style="stroke:${L}"`)).join("") + line("M78 330H122M282 330H326", 11),
  // 10. Dingklik
  fill("M98 214H302Q312 214 312 226V250H88V226Q88 214 98 214Z") + line("M120 250L104 342M280 250L296 342", 21) + line("M116 296H284", 11) + fill("M176 224H224V236H176Z", L),
  // 11. Kursi tukang cukur
  fill("M146 54H254Q264 54 262 66L256 96H144L138 66Q136 54 146 54Z") + fill("M130 104H270L280 214H120Z") + fill("M96 206H304V244H96Z") +
    line("M96 164V206M304 164V206", 11) + fill("M78 148H122V166H78ZM278 148H322V166H278Z") + fill("M182 244H218V312H182Z") + fill("M128 312H272L288 342H112Z") + line("M150 128H250M146 156H254M142 184H258", 6, `style="stroke:${L}"`) + fill("M108 268H182V280H108Z"),
  // 12. Kursi lipat
  line("M140 64L262 342M256 64L134 342", 13) + slats(148, 250, [82, 106], 15) + fill("M104 206H292L280 232H116Z") + line("M150 300H248", 9),
];

const dots = Array.from({ length: 15 }, (_, r) =>
  Array.from({ length: 21 }, (_, c) => {
    const [x, y] = [c * 20 + (r % 2) * 10, 392 - r * 14];
    return `<circle cx="${x}" cy="${y}" r="${n(4.6 - r * 0.3)}" fill="${P}"/>`;
  }).join("")
).join("");
CHAIRS.forEach((chair, i) => save(`kursi-${i + 1}`, 400, 400, `<path d="M0 0H400V400H0Z" fill="${L}"/>${dots}${shade}${chair}`));

console.log(`${DIORAMA_CARDS} lapis laut dan ${CHAIRS.length} kursi tersimpan di public/art`);
