import { blank, type Picture } from "./pixels";

const HEIGHT = 24; // from the top of a tall letter to the bottom of a "g"
const LINE_HEIGHT = 26;
const SPACE = 7;
const GAP = 2; // between two letters
const DEPTH = 2; // how thick the letters are, like blocks standing on a table

const repeat = (row: string, times: number) => Array<string>(times).fill(row);
const none = (rows: number) => repeat("", rows);

/** The headline's own letters, drawn from the top down. */
const LETTERS: Record<string, string[]> = {
  B: ["#############", "##############", "###############", ...repeat("..####.....####", 4), "..####....####", "..############", "..###########", "..############", "..####....#####", ...repeat("..####.....####", 4), "###############", "##############", "#############"],
  S: ["...#######.##", ".############", "#############", "#####...#####", "####......###", "####.......##", "######", "##########", ".###########", "...##########", "......#######", ".........####", "##.......####", "###......####", "####.....####", "#####...#####", "#############", "############", "##.#######"],
  a: [...none(6), "..########", ".##########", ".###########", ".##....#####", "........####", "..##########", ".###########", "#####...####", "####....####", "####...#####", "##############", ".#############", "..#####.######"],
  b: [...repeat("######", 3), ...repeat("..####", 3), "..####.######", "..############", "..#############", "..#####...#####", ...repeat("..####.....####", 5), "..#####...#####", "..#############", "..############", "..####.######"],
  d: [...repeat(".......######", 3), ...repeat(".........####", 3), "..######.####", ".############", "#############", "#####...#####", ...repeat("####.....####", 5), "#####...#####", "###############", ".##############", "..######.######"],
  e: [...none(6), "...#######", ".###########", "#############", ...repeat("####.....####", 2), ...repeat("#############", 2), ...repeat("####", 2), "#####.....##", "#############", ".###########", "...########"],
  g: [...none(6), "..######.#####", ".#############", "##############", "#####...#####", ...repeat("####.....####", 5), "#####...#####", "#############", ".############", "..######.####", ".........####", ".##......####", ".############", ".###########", "..#########"],
  i: [...repeat("..####", 4), ...none(2), ...repeat("######", 3), ...repeat("..####", 7), ...repeat("########", 3)],
  j: [...repeat("...####", 4), ...none(2), ...repeat(".######", 3), ...repeat("...####", 12), "#######", "######", "#####"],
  l: [...repeat("######", 3), ...repeat("..####", 13), ...repeat("########", 3)],
  m: [...none(6), "#####..####....####", "############.#######", "#####################", ".#####...####....####", ...repeat(".####....####....####", 6), ...repeat("######..######..######", 3)],
  o: [...none(6), "...#######", ".###########", "#############", "#####...#####", ...repeat("####.....####", 5), "#####...#####", "#############", ".###########", "...#######"],
  ".": [...none(15), ...repeat("####", 4)],
};

const widthOf = (letter: string) => Math.max(...LETTERS[letter].map((row) => row.length));

/** Draws lines of text in block letters. */
export function headline(lines: string[]): Picture {
  const widths = lines.map((text) => [...text].reduce((sum, letter) => sum + (letter === " " ? SPACE - GAP : widthOf(letter) + GAP), 0));
  const picture = blank(Math.max(...widths), LINE_HEIGHT * (lines.length - 1) + HEIGHT + DEPTH);
  lines.forEach((text, index) => {
    let x = 0;
    for (const letter of text) {
      if (letter !== " ") drawLetter(picture, LETTERS[letter], x, index * LINE_HEIGHT);
      x += letter === " " ? SPACE - GAP : widthOf(letter) + GAP;
    }
  });
  return picture;
}

/** The side of the block goes first, so the front covers it. */
function drawLetter(picture: Picture, rows: string[], left: number, top: number) {
  for (let drop = DEPTH; drop >= 0; drop--) {
    const ink = drop > 0 ? "d" : "b";
    rows.forEach((row, y) => [...row].forEach((dot, x) => dot === "#" && (picture[top + y + drop][left + x] = ink)));
  }
}
