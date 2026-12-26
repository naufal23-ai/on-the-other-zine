/**
 * Huruf untuk sulam silang: tiap huruf kisi kotak, satu "#" satu silang.
 * Huruf baru cukup ditambahkan ke STITCH_FONTS; tinggi semua hurufnya sama.
 */
import type { StitchFontId } from "@/types/zine";
import { EMBUN, KALA, KOPI, RASI, castShadow, stampLetters } from "./stitch-alphabets-own.ts";
import { ARTHUR, BELOVED, FLORIAN, KENSINGTON, PENELOPE, ROSEWOOD, WINIFRED } from "./stitch-alphabets.ts";

export interface StitchFont {
  name: string;
  /** Dua kata tentang gayanya, untuk daftar pilihan. */
  look: string;
  /** Satu kalimat untuk membantu memilih. */
  note: string;
  height: number;
  /** Kotak kosong antar huruf. */
  gap: number;
  /** Lebar spasi. */
  space: number;
  /** Huruf kecilnya bersambung, jadi tidak diberi jarak. */
  joined?: boolean;
  glyphs: Record<string, string[]>;
}

/** "ABC" ditulis berdampingan dan dipisah dua kotak kosong, supaya bentuknya terbaca di kode. */
function read(letters: string, height: number, block: string): Record<string, string[]> {
  const lines = block.split("\n").filter((line) => line.trim() !== "");
  const out: Record<string, string[]> = {};
  const names = [...letters];
  for (let band = 0; band * height < lines.length; band++) {
    const rows = lines.slice(band * height, (band + 1) * height).map((line) => line.trim().split(/\s+/));
    rows[0].forEach((_, i) => {
      const name = names.shift();
      if (name) out[name] = rows.map((cells) => cells[i]);
    });
  }
  return out;
}

const KOTAK = read(
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?-'&+",
  7,
  `
.###. ####. .###. ####. ##### ##### .###. #...# ### ..### #...#
#...# #...# #...# #...# #.... #.... #...# #...# .#. ...#. #..#.
#...# #...# #.... #...# #.... #.... #.... #...# .#. ...#. #.#..
##### ####. #.... #...# ####. ####. #.### ##### .#. ...#. ##...
#...# #...# #.... #...# #.... #.... #...# #...# .#. ...#. #.#..
#...# #...# #...# #...# #.... #.... #...# #...# .#. #..#. #..#.
#...# ####. .###. ####. ##### #.... .###. #...# ### .##.. #...#

#.... #...# #...# .###. ####. .###. ####. .#### ##### #...# #...#
#.... ##.## ##..# #...# #...# #...# #...# #.... ..#.. #...# #...#
#.... #.#.# #.#.# #...# #...# #...# #...# #.... ..#.. #...# #...#
#.... #.#.# #.#.# #...# ####. #...# ####. .###. ..#.. #...# #...#
#.... #...# #..## #...# #.... #.#.# #.#.. ....# ..#.. #...# #...#
#.... #...# #...# #...# #.... #..#. #..#. ....# ..#.. #...# .#.#.
##### #...# #...# .###. #.... .##.# #...# ####. ..#.. .###. ..#..

#...# #...# #...# ##### .###. ..#.. .###. ####. #..#. ##### .###.
#...# #...# #...# ....# #...# .##.. #...# ....# #..#. #.... #....
#...# .#.#. .#.#. ...#. #..## ..#.. ....# ....# #..#. ####. #....
#.#.# ..#.. ..#.. ..#.. #.#.# ..#.. ..##. .###. ##### ....# ####.
#.#.# .#.#. ..#.. .#... ##..# ..#.. .#... ....# ...#. ....# #...#
##.## #...# ..#.. #.... #...# ..#.. #.... ....# ...#. #...# #...#
#...# #...# ..#.. ##### .###. .###. ##### ####. ...#. .###. .###.

##### .###. .###. . .. # .###. ... # .##.. ...
....# #...# #...# . .. # #...# ... # #..#. ...
...#. #...# #...# . .. # ....# ... . #.#.. .#.
...#. .###. .#### . .. # ..##. ### . .#... ###
..#.. #...# ....# . .. # ..#.. ... . #.#.# .#.
..#.. #...# ....# . .# . ..... ... . #..#. ...
..#.. .###. .###. # #. # ..#.. ... . .##.# ...
`
);

const KECIL = read(
  "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,!?-'&+",
  5,
  `
.#. ##. .## ##. ### ### .## #.# ### ..# #.# #.. #...# #..# .#.
#.# #.# #.. #.# #.. #.. #.. #.# .#. ..# #.# #.. ##.## ##.# #.#
### ##. #.. #.# ##. ##. #.# ### .#. ..# ##. #.. #.#.# #.## #.#
#.# #.# #.. #.# #.. #.. #.# #.# .#. #.# #.# #.. #...# #..# #.#
#.# ##. .## ##. ### #.. .## #.# ### .#. #.# ### #...# #..# .#.

##. .#. ##. .## ### #.# #.# #...# #.# #.# ### ### .#. ##. ##.
#.# #.# #.# #.. .#. #.# #.# #...# #.# #.# ..# #.# ##. ..# ..#
##. #.# ##. .#. .#. #.# #.# #.#.# .#. .#. .#. #.# .#. .#. .#.
#.. ##. #.# ..# .#. #.# #.# ##.## #.# .#. #.. #.# .#. #.. ..#
#.. .## #.# ##. .#. ### .#. #...# #.# .#. ### ### ### ### ##.

#.# ### .## ### .#. .#. . .. # ##. .. # .#.. ...
#.# #.. #.. ..# #.# #.# . .. # ..# .. # #.#. .#.
### ##. ##. .#. .#. .## . .. # .#. ## . .#.. ###
..# ..# #.# .#. #.# ..# . .# . ... .. . #.## .#.
..# ##. .#. .#. .#. ##. # #. # .#. .. . .#.# ...
`
);

export const STITCH_FONTS: Record<StitchFontId, StitchFont> = {
  kotak: { name: "Kotak", look: "tegas", note: "Tegas dan gampang dibaca.", height: 7, gap: 1, space: 3, glyphs: KOTAK },
  kecil: { name: "Kecil", look: "mungil", note: "Paling hemat tempat.", height: 5, gap: 1, space: 2, glyphs: KECIL },
  winifred: { name: "Winifred", look: "tulisan tangan", note: "Tulisan tangan. Huruf kecilnya bersambung.", height: 11, gap: 1, space: 3, joined: true, glyphs: WINIFRED },
  kensington: { name: "Kensington", look: "tinggi ramping", note: "Tinggi dan ramping, muat untuk nama panjang.", height: 11, gap: 1, space: 3, glyphs: KENSINGTON },
  arthur: { name: "Arthur", look: "huruf buku", note: "Berkait seperti huruf buku, besar dan kecil.", height: 10, gap: 1, space: 3, glyphs: ARTHUR },
  rosewood: { name: "Rosewood", look: "poster koboi", note: "Tebal seperti poster koboi.", height: 9, gap: 1, space: 3, glyphs: ROSEWOOD },
  penelope: { name: "Penelope", look: "art deco", note: "Art deco dengan bundaran lebar.", height: 9, gap: 1, space: 3, glyphs: PENELOPE },
  beloved: { name: "Beloved", look: "inisial hati", note: "Inisial berikal dengan hati. Pas untuk satu sampai tiga huruf.", height: 11, gap: 1, space: 4, glyphs: BELOVED },
  florian: { name: "Florian", look: "inisial bunga", note: "Inisial berdaun dan berbunga. Pas untuk satu sampai tiga huruf.", height: 11, gap: 1, space: 4, glyphs: FLORIAN },
  embun: { name: "Embun", look: "minimalis", note: "Huruf kecil semua, tipis dan lapang.", height: 10, gap: 2, space: 4, glyphs: EMBUN },
  kala: { name: "Kala", look: "majalah mode", note: "Tebal bertemu tipis. Pas untuk satu kata pendek.", height: 11, gap: 1, space: 4, glyphs: KALA },
  kopi: { name: "Kopi", look: "retro bulat", note: "Huruf kecil semua, gemuk seperti sampul piringan hitam.", height: 11, gap: 1, space: 3, glyphs: KOPI },
  rasi: { name: "Rasi", look: "rasi bintang", note: "Titik-titik berjarak, silangnya sedikit. Paling bagus di kartu gelap.", height: 9, gap: 3, space: 5, glyphs: RASI },
  prangko: { name: "Prangko", look: "deretan prangko", note: "Hurufnya memakai benang kedua. Silangnya banyak, muat empat huruf sebaris.", height: 11, gap: 1, space: 2, glyphs: stampLetters(KOTAK) },
  senja: { name: "Senja", look: "berbayang", note: "Bayangannya memakai benang kedua.", height: 8, gap: 1, space: 3, glyphs: castShadow(KOTAK) },
};

export const STITCH_FONT_IDS = Object.keys(STITCH_FONTS) as StitchFontId[];

const isSmall = (c: string) => c >= "a" && c <= "z";

/** Tulisan jadi baris kotak, tiap baris di tengah. Besar dan kecil saling menggantikan bila salah satunya tidak ada. */
export function wordRows(text: string, font: StitchFontId): string[] {
  const { glyphs, height, gap, space, joined } = STITCH_FONTS[font];
  const lines = text.split("\n").map((line) => {
    const rows = Array<string>(height).fill("");
    let before = "";
    for (const typed of line) {
      const c = [typed, typed.toUpperCase(), typed.toLowerCase()].find((k) => glyphs[k]) ?? typed;
      const glyph = c === " " ? Array<string>(height).fill(".".repeat(space)) : glyphs[c];
      if (!glyph) continue;
      const apart = !before || (joined && isSmall(before) && isSmall(c)) ? 0 : gap;
      glyph.forEach((row, r) => (rows[r] += ".".repeat(apart) + row));
      before = c;
    }
    return rows;
  });
  const width = Math.max(0, ...lines.map((l) => l[0].length));
  // Spasi atau tanda yang tidak punya bentuk saja tidak menghasilkan apa-apa.
  if (!lines.some((rows) => rows.some((row) => row.includes("#")))) return [];
  return lines.flatMap((rows, i) => {
    const left = Math.floor((width - rows[0].length) / 2);
    const padded = rows.map((row) => ".".repeat(left) + row + ".".repeat(width - row.length - left));
    return i ? [...Array(2).fill(".".repeat(width)), ...padded] : padded;
  });
}
