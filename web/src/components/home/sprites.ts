// Small drawings for the pictures on the home page. The letters are explained in pixels.ts.

/** It looks left, at the small model on the other plate. */
export const BIG_MODEL = [
  "........bbbbbbbb........",
  ".......bbbbbbbbbb.......",
  "......bbiiiiiiiibb......",
  "......biiiiiiiiiib......",
  "......bieeiieeiiib......",
  "......bieeiieeiiib......",
  "......biiiiiiiiiib......",
  "......bbbbbbbbbbbb......",
  ".........llllll.........",
  "...bbbbbbbbbbbbbbbbbb...",
  ".bbbbbbbbbbbbbbbbbbbbbb.",
  "bbbbbbbbbbbbbbbbbbbbbbbb",
  "bbbbkbbbbbbbbbbbbbbkbbbb",
  "bbbbkbbkkkkkbbbbkbbkbbbb",
  "bbbbkbbbbbbbbbbbbbbkbbbb",
  "bbbbkbbkkkkkbbbbbbbkbbbb",
  "bbbbkbbbbbbbbbbbbbbkbbbb",
  ".bbbkbbbbbbbbbbbbbbkbbb.",
  ".bb..bbbbbbbbbbbbbb..bb.",
  ".....bbbbbbbbbbbbbb.....",
  ".....bbbbb....bbbbb.....",
  ".....bbbbb....bbbbb.....",
  "....bbbbbb....bbbbbb....",
];

/** The small model with both hands up, to hold a letter. It looks where it walks. */
export const SMALL_MODEL = [
  "aa..........aa",
  ".a.aaaaaaaa.a.",
  ".a.aaaaaaaa.a.",
  ".a.aaaiaaia.a.",
  ".a.aaaiaaia.a.",
  ".a.aaaaaaaa.a.",
  ".aa..aaaa..aa.",
  "..aaaaaaaaaa..",
  "...aaaaaaaa...",
  "...aaaaaaaa...",
  "....aa..aa....",
  "....aa..aa....",
];

/** The same, in the middle of a step. */
export const SMALL_STEP = [...SMALL_MODEL.slice(0, 10), "...aa....aa...", "...a......aa.."];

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

const SHELF_ROW = [
  "dddddddddddddddddddddddddddd",
  "dssssssssssssdssssssssssssdd",
  "dssssssssssssdssssssssssssdd",
  "dssaaaaaaaassdssaaaaaaaassdd",
  "dssaaaaaaaassdssaaaaaaaassdd",
  "dssaaaiaaiassdssaaaiaaiassdd",
  "dssaaaiaaiassdssaaaiaaiassdd",
  "dssaaaaaaaassdssaaaaaaaassdd",
];

/** The shelf the cheaper models come from. */
export const SHELF = [...SHELF_ROW, ...SHELF_ROW, ...SHELF_ROW, ...SHELF_ROW, SHELF_ROW[0], SHELF_ROW[0], SHELF_ROW[0]];

/** What the sign on the scale shows once a small model has been weighed. */
export const TICK = [".......", ".....bb", "....bb.", "bb.bb..", ".bbb...", "..b...."];
export const CROSS = ["bb...bb", ".bb.bb.", "..bbb..", "..bbb..", ".bb.bb.", "bb...bb"];
