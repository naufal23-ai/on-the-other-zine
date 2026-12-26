/**
 * Motif sulam yang simpel: kecil, paling banyak dua benang, dan paling banyak
 * 60 silang. Digambar sendiri. "#" benang utama, "o" benang kedua, "." kosong.
 */
import type { StitchMotif } from "./stitch-motifs.ts";

const art = (id: string, name: string, group: StitchMotif["group"], drawing: string): StitchMotif => ({
  id,
  name,
  group,
  rows: drawing.trim().split(/\s+/),
});

/** Pola pendek yang diulang mendatar, dipotong di `width` supaya ujungnya simetris. */
const strip = (id: string, name: string, unit: string, width: number): StitchMotif => ({
  id,
  name,
  group: "hiasan",
  rows: unit.trim().split(/\s+/).map((row) => row.repeat(Math.ceil(width / row.length)).slice(0, width)),
});

/** Bingkai titik-titik persis di batas lubang terluar kartu. */
const FRAME = 39;
const frame: StitchMotif = {
  id: "bingkai",
  name: "Bingkai",
  group: "hiasan",
  rows: Array.from({ length: FRAME }, (_, r) =>
    Array.from({ length: FRAME }, (_, c) => {
      const edge = r === 0 || c === 0 || r === FRAME - 1 || c === FRAME - 1;
      return edge && (r + c) % 2 === 0 ? "#" : ".";
    }).join("")
  ),
};

export const SIMPLE_MOTIFS: StitchMotif[] = [
  art("ikan", "Ikan", "hewan", `
...####...#
.#######.##
##o########
###########
.#######.##
...####...#`),
  art("burung", "Burung", "hewan", `
..###....
.#####...
oo#.##...
..#####.#
..#######
..######.
...####..
....o.o..`),
  art("kupu", "Kupu-kupu", "hewan", `
##.....##
####.####
#o##o##o#
.###o###.
..##o##..
.###o###.
.##...##.`),
  art("kura", "Kura-kura", "hewan", `
...####....
..#o##o#.oo
.########oo
.##o##o##o.
.oo....oo..`),
  art("kelinci", "Kelinci", "hewan", `
.#...#.
.#...#.
.##.##.
.#####.
##.#.##
#######
###o###
.#####.`),
  art("bebek", "Bebek", "hewan", `
...###...
..##.##..
oo#####..
...####.#
.########
.########
..######.
...####..`),
  art("kepik", "Kepik", "hewan", `
..ooo..
.##o##.
#o#o#o#
###o###
#o#o#o#
.##o##.`),

  art("tulip", "Tulip", "alam", `
#..#..#
#.#.#.#
#######
#######
.#####.
...o...
o..o..o
.o.o.o.
..ooo..`),
  art("daun", "Daun", "alam", `
....###
..##o##
.##o###
.#o####
##o###.
.o###..
o......`),
  art("kaktus", "Kaktus", "alam", `
...###...
...###..#
#..###..#
#..###.##
##.#####.
.#####...
...###...
..ooooo..
..ooooo..
...ooo...`),
  art("jamur", "Jamur", "alam", `
..#####..
.##o####.
#####o###
#o#######
...ooo...
...ooo...
..ooooo..`),
  art("kembang", "Kembang", "alam", `
.##.##.
#######
.##o##.
#######
.##.##.`),
  art("semanggi", "Semanggi", "alam", `
..###..
..###..
##.#.##
#######
##.#.##
...#...
...##..`),
  art("cemara", "Cemara", "alam", `
....#....
...###...
..#####..
...###...
..#####..
.#######.
..#####..
.#######.
#########
....o....
....o....`),
  art("bulan", "Bulan", "alam", `
..###..
.##....
##...o.
##..ooo
##...o.
.##...#
..####.`),

  art("ceri", "Ceri", "makanan", `
....oo..
...o.o..
..o...o.
.##..##.
####.###
####.###
.##..##.`),
  art("semangka", "Semangka", "makanan", `
o#########o
o##.###.##o
.o#######o.
..o##.##o..
...ooooo...`),
  art("stroberi", "Stroberi", "makanan", `
..o.o..
.ooooo.
#######
##.#.##
#######
.##.##.
..###..
...#...`),
  art("eskrim", "Es krim", "makanan", `
..###..
.#####.
#######
#######
ooooooo
.o.o.o.
.ooooo.
..o.o..
..ooo..
...o...`),
  art("cangkir", "Cangkir", "makanan", `
..o..o...
...o..o..
..o..o...
.........
#######..
#########
#######.#
#########
.#####...`),
  art("cabai", "Cabai", "makanan", `
......o
.....o.
...ooo.
...###.
..####.
.####..
####...
##.....`),

  art("payung", "Payung", "benda", `
....#....
..#####..
.#######.
#########
....o....
....o....
..o.o....
..ooo....`),
  art("perahu", "Perahu", "benda", `
....#......
...##.o....
..###.oo...
.####.ooo..
#####.oooo.
...........
###########
.#########.
..#######..`),
  art("balon", "Balon", "benda", `
.###.
#####
#.###
#####
#####
.###.
..#..
..o..
.o...
..o..
...o.`),
  art("kunci", "Kunci", "benda", `
.###.......
#...#......
#...#######
#...#..#.#.
.###...#.#.`),
  art("kado", "Kado", "benda", `
..oo.oo..
..o.o.o..
...ooo...
####o####
####o####
ooooooooo
####o####
####o####`),
  art("amplop", "Amplop", "benda", `
###########
##.......##
#.#.....#.#
#..#...#..#
#...#.#...#
#....#....#
#.........#
###########`),
  art("kacamata", "Kacamata", "benda", `
.###...###.
#...###...#
#...#.#...#
.###...###.`),
  art("nada", "Nada", "benda", `
..#####
..#####
..#...#
..#...#
..#...#
.##..##
###.###
.#...#.`),
  art("jangkar", "Jangkar", "benda", `
....#....
...#.#...
....#....
..#####..
....#....
#...#...#
##..#..##
.##.#.##.
..#####..`),

  art("hati-kecil", "Hati kecil", "hiasan", `
.#.#.
#####
.###.
..#..`),
  art("sudut", "Sudut", "hiasan", `
#########
#........
#.#####..
#.#......
#.#.o....
#.#......
#.#......
#........
#........`),
  strip("titik", "Titik", "#.o.", 37),
  strip("zigzag", "Zigzag", `
#...
.#.#
..#.`, 37),
  strip("deret-hati", "Deret hati", `
.#.#..
#.#.#.
.#.#..
..#...`, 35),
  strip("deret-bunga", "Deret bunga", `
.o....
o#o.#.
.o....`, 33),
  strip("sulur", "Sulur", `
.o......
..o.....
########
......o.
.....o..`, 32),
  frame,
];
