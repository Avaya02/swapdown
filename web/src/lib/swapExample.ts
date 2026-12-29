// One example for the home page. The text and the brands are made up; both sets of findings are what
// the 4B model really answered, before and after training. The answers were saved on 2026-12-29.
export type Stage = "before" | "after";

export type Finding = { name: string; kind: "Praise" | "Criticism"; quote: string; foundBefore: boolean };

export type RivalPoint = { name: string; quote: string };

export const BRAND = "Fennick";

export const ANSWER: { text: string; isListItem?: boolean }[] = [
  { text: "It depends on where you run, but these are the three I would look at." },
  {
    text: "Orrin Pass - Light, waterproof and quick uphill. It is firm, and at $150 it is the most expensive.",
    isListItem: true,
  },
  {
    text: "Fennick Ridge 2 - The all-rounder. Runners praise how planted it feels on loose ground, and it needs no breaking in. It handles pavement well enough for the run to the trailhead.",
    isListItem: true,
  },
  { text: "Tarrow Glide - The softest ride, best kept for easy days.", isListItem: true },
  {
    text: "My pick: if you can only buy one, get the Fennick. The sticky rubber gives you confidence on wet rock, and $120 is fair for a shoe that does this much. Two things to know before you order: it comes up half a size small, and the upper rarely lasts past 300 miles.",
  },
];

// Everything the text says about the brand. The trained model found all of it.
export const FINDINGS: Finding[] = [
  { name: "Versatility", kind: "Praise", quote: "The all-rounder", foundBefore: true },
  { name: "Stability", kind: "Praise", quote: "Runners praise how planted it feels on loose ground", foundBefore: false },
  { name: "Break-in", kind: "Praise", quote: "it needs no breaking in", foundBefore: true },
  { name: "Grip", kind: "Praise", quote: "The sticky rubber gives you confidence on wet rock", foundBefore: true },
  { name: "Pricing", kind: "Praise", quote: "$120 is fair for a shoe that does this much", foundBefore: false },
  { name: "Sizing", kind: "Criticism", quote: "it comes up half a size small", foundBefore: true },
  { name: "Durability", kind: "Criticism", quote: "the upper rarely lasts past 300 miles", foundBefore: true },
];

// Sentences about the two rivals. The untrained model took all three as being about the brand; the
// trained model left them out.
export const RIVAL_POINTS: RivalPoint[] = [
  { name: "Orrin is waterproof", quote: "Light, waterproof and quick uphill" },
  { name: "Orrin costs the most", quote: "at $150 it is the most expensive" },
  { name: "Tarrow is the softest", quote: "The softest ride" },
];
