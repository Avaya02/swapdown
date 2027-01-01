// Small drawings for the pictures on the home page. The letters are explained in pixels.ts.

/** Its empty first row leaves a gap under a letter on its head. */
export const BIG_MODEL = [
  "................................",
  "...........bbbbbbbbbb...........",
  "..........bbbbbbbbbbbb..........",
  "........bbbbbbbbbbbbbbbb........",
  "........bbiiiiiiiiiiiibb........",
  "........biiiiiiiiiiiiiib........",
  "........biiiiiieeiiieeib........",
  "........biiiiiieeiiieeib........",
  "........biiiiiieeiiieeib........",
  "........biiiiiiiiiiiiiib........",
  "........bbiiiiiiiiiiiibb........",
  "........bbbbbbbbbbbbbbbb........",
  "...........llllllllll...........",
  "....bbbbbbbbbbbbbbbbbbbbbbbb....",
  "..bbbbbbbbbbbbbbbbbbbbbbbbbbbb..",
  ".bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.",
  ".bbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.",
  "bbbbbkbbbbbbbbbbbbbbbbbbbbkbbbbb",
  "bbbbbkbbbbbbbbbbbbbbbbbbbbkbbbbb",
  "bbbbbkbbbkkkkkkkkbbbbbkkbbkbbbbb",
  "bbbbbkbbbbbbbbbbbbbbbbkkbbkbbbbb",
  "bbbbbkbbbkkkkkkkkbbbbbbbbbkbbbbb",
  "bbbbbkbbbbbbbbbbbbbbbbbbbbkbbbbb",
  "bbbbbkbbbkkkkkkkkbbbbbbbbbkbbbbb",
  "bbbbbkbbbbbbbbbbbbbbbbbbbbkbbbbb",
  "bbbbbkbbbbbbbbbbbbbbbbbbbbkbbbbb",
  ".bbbbkbbbbbbbbbbbbbbbbbbbbkbbbb.",
  ".bbbbkbbbbbbbbbbbbbbbbbbbbkbbbb.",
  ".bb.b.bbbbbbbbbbbbbbbbbbbb.b.bb.",
  "......bbbbbbbbbbbbbbbbbbbb......",
  "......bbbbbbbbbbbbbbbbbbbb......",
  ".......bbbbbbb....bbbbbbb.......",
  ".......bbbbbbb....bbbbbbb.......",
  "......bbbbbbbb....bbbbbbbb......",
];

export const SMALL_MODEL = [
  ".....aa.....",
  "..aaaaaaaa..",
  "..aaaaaaaa..",
  "..aiaaiaaa..",
  "..aiaaiaaa..",
  "..aaaaaaaa..",
  "....aaaa....",
  ".aaaaaaaaaa.",
  ".a.aaaaaa.a.",
  ".a.aaaaaa.a.",
  "...aa..aa...",
  "...aa..aa...",
];

/** The small model with both hands up, to hold a letter. */
export const SMALL_CARRIER = [
  "aa..........aa",
  ".a.aaaaaaaa.a.",
  ".a.aaaaaaaa.a.",
  ".a.aiaaiaaa.a.",
  ".a.aiaaiaaa.a.",
  ".a.aaaaaaaa.a.",
  ".aa..aaaa..aa.",
  "..aaaaaaaaaa..",
  "...aaaaaaaa...",
  "...aaaaaaaa...",
  "....aa..aa....",
  "....aa..aa....",
];

export const LETTER = [
  "bbbbbbbbbbbb",
  "bkbbbbbbbbkb",
  "bbkbbbbbbkbb",
  "bbbkbbbbkbbb",
  "bbbbkbbkbbbb",
  "bbbbbkkbbbbb",
  "bbbbbbbbbbbb",
  "bbbbbbbbbbbb",
];

export const DONE_LETTER = [
  "aaaaaaaaaaaa",
  "aaaaaaaaiiaa",
  "aaaaaaaiiaaa",
  "aaiiaaiiaaaa",
  "aaaiiiiaaaaa",
  "aaaaiiaaaaaa",
  "aaaaaaaaaaaa",
  "aaaaaaaaaaaa",
];

/** A graduation cap, for a small model that was trained. */
export const CAP = [
  "......bb......",
  "...bbbbbbbb...",
  "bbbbbbbbbbbbbb",
  "...bbbbbbbbl..",
  "...bbbbbbbbl..",
  "...........l..",
];

/** The customer's app, on a screen. */
export const APP = [
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbkbkbkbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bkkkkkkkkkkkkkkkkkkkkkkkkkkb",
  "bkbbbbbbbbbbbkkkkkkkkkkkkkkb",
  "bkbbbbbbbbbbbkkkkkkkkkkkkkkb",
  "bkkkkkkkkkkkkkkkkkkkkkkkkkkb",
  "bkkkkkkkkkkkllllllllllllllkb",
  "bkkkkkkkkkkkllllllllllllllkb",
  "bkkkkkkkkkkkllllllllllllllkb",
  "bkkkkkkkkkkkkkkkkkkkkkkkkkkb",
  "bkbbbbbbbbkkkkkkkkkkkkkkkkkb",
  "bkbbbbbbbbkkkkkkkkkkkkkkkkkb",
  "bkkkkkkkkkkkkkkkkkkkkkkkkkkb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "...........bbbbbb...........",
  "...........bbbbbb...........",
  "........bbbbbbbbbbbb........",
];

/** Where Swapdown keeps the copies, with its logo on the front. */
export const TRAY = [
  "bb................bb",
  "bb................bb",
  "bbbbbbbbbbbbbbbbbbbb",
  "bbbbbbkkkkkbbbbbbbbb",
  "bbbbbbkkkkkbbbbbbbbb",
  "bbbbbbkkkkkbaabbbbbb",
  "bbbbbbkkkkkbaabbbbbb",
  "bbbbbbbbbbbbbbbbbbbb",
];

/** The copy of a letter. */
export const COPY = LETTER.map((row) => row.replaceAll("b", "l").replaceAll("k", "b"));

/** The model that marks the answers. It can't see who wrote them. */
export const MARKER = [
  "..........bbbbbbbbbb.....",
  ".........bbbbbbbbbbbb....",
  "........bbbbbbbbbbbbbb...",
  "........bbbbbbbbbbbbbb...",
  "........lllllllllllllll..",
  "........llllllllllllllll.",
  "........lllllllllllllllll",
  "........bbbbbbbbbbbbbb.ll",
  "........bbbbbbbbbbbbbb..l",
  ".lll....bbbkkkkbbbbbbb...",
  ".lll.....bbbbbbbbbbbb....",
  ".lll.........bbbb........",
  ".lll....bbbbbbbbbbbbbb...",
  "bbbbbbbbbbbbbbbbbbbbbbb..",
  "bbbbbbbbbbbbbbbbbbbbkbb..",
  ".lll....bbbbbbbbbbbbkbb..",
  ".lll.....bbbbbbbbbbbkbb..",
  ".lll.....bbbbbbbbbbbkbb..",
  ".lll.....bbbbbbbbbbbkbb..",
  ".iii.....bbbbbbbbbbbb....",
  "..i......bbbbbbbbbbbb....",
  "..........bbbb..bbbb.....",
  "..........bbbb..bbbb.....",
  ".........bbbbb..bbbbb....",
];

export const RIGHT_ANSWER = [
  "bbbbbbbbbbb....",
  "bbbbbbbbbbbb...",
  "bbkkkkkkbbbbb..",
  "bbbbbbbbbbbbbbb",
  "bbkkkkkkkkkkkbb",
  "bbbbbbbbbbbbbbb",
  "bbkkkkkkkkbbbbb",
  "bbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbb",
  "bbbbbbbbbbbkkbb",
  "bbbbbbbbbbkkbbb",
  "bbbkkbbbbkkbbbb",
  "bbbbkkbbkkbbbbb",
  "bbbbbkkkkbbbbbb",
  "bbbbbbkkbbbbbbb",
  "bbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbb",
];

export const WRONG_ANSWER = [
  "bbbbbbbbbbb....",
  "bbbbbbbbbbbb...",
  "bbkkkkkkkkbbb..",
  "bbbbbbbbbbbbbbb",
  "bbkkkkkkkbbbbbb",
  "bbbbbbbbbbbbbbb",
  "bbkkkkkkkkkkkbb",
  "bbbbbbbbbbbbbbb",
  "bbbbkkbbbkkbbbb",
  "bbbbbkkbkkbbbbb",
  "bbbbbbkkkbbbbbb",
  "bbbbbbbkbbbbbbb",
  "bbbbbbkkkbbbbbb",
  "bbbbbkkbkkbbbbb",
  "bbbbkkbbbkkbbbb",
  "bbbbbbbbbbbbbbb",
  "bbbbbbbbbbbbbbb",
];
