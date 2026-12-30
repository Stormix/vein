/** The sample project in the demos: a small blood bank. Everything Vein says about it is word for word. */
export type Fn = 'isFresh' | 'label' | 'leeches';

interface File {
  name: string;
  /** Lines as [number, code]. A … stands for a part left out of the picture. */
  rows: [line: number, code: string][];
  /** Vein could only match the calls in this file by name. */
  guess?: boolean;
}

export const FILES: File[] = [
  {
    name: 'src/units.ts',
    rows: [
      [3, 'export function isFresh(unit: Unit, days: number): boolean {'],
      [7, 'export function label(unit: Unit): string {'],
    ],
  },
  { name: 'src/leeches.ts', rows: [[1, 'function leeches(): number {']] },
  {
    name: 'src/fridge.ts',
    rows: [
      [1, 'import { isFresh, label, type Unit } from "./units.ts";'],
      [4, '  const fresh = units.filter((unit) => isFresh(unit, 42));'],
      [5, '  return fresh.map((unit) => label(unit));'],
    ],
  },
  {
    name: 'src/ward.ts',
    rows: [
      [1, 'import { isFresh, type Unit } from "./units.ts";'],
      [4, '  return isFresh(unit, 42);'],
    ],
  },
  {
    name: 'test/units.test.mjs',
    guess: true,
    rows: [[5, 'test("day 42 is the last day", () => … isFresh({ … }, 42) …);']],
  },
];

export const CALLERS: Record<Fn, string> = {
  isFresh: `callers of isFresh at src/units.ts:3
src/fridge.ts:4 confirmed
src/ward.ts:4 confirmed
test/units.test.mjs:5 guess (matched by name)`,
  label: `callers of label at src/units.ts:7
src/fridge.ts:5 confirmed`,
  leeches: `callers of leeches at src/leeches.ts:1
none found`,
};

/** What `rename` answers: one line per file, with the first line it changed there. */
const RENAMED: Record<Fn, (name: string) => string[]> = {
  isFresh: (name) => [
    `changed src/units.ts from line 3 (16 lines to 16): export function ${name}(unit: Unit, days: number): boolean {`,
    `changed src/fridge.ts from line 1 (13 lines to 13): import { ${name}, label, type Unit } from "./units.ts";`,
    `changed src/ward.ts from line 1 (12 lines to 12): import { ${name}, type Unit } from "./units.ts";`,
    `changed test/units.test.mjs from line 3 (6 lines to 6): import { ${name} } from "../src/units.ts";`,
  ],
  label: (name) => [
    `changed src/units.ts from line 7 (16 lines to 16): export function ${name}(unit: Unit): string {`,
    `changed src/fridge.ts from line 1 (13 lines to 13): import { isFresh, ${name}, type Unit } from "./units.ts";`,
  ],
  leeches: (name) => [`changed src/leeches.ts from line 1 (4 lines to 4): function ${name}(): number {`],
};
export const renamed = (fn: Fn, name: string) => RENAMED[fn](name).join('\n');
export const undone = (fn: Fn) => ['undone:', ...RENAMED[fn](fn).reverse()].join('\n');

/** The name the field suggests for each function. */
export const BETTER: Record<Fn, string> = { isFresh: 'stillGood', label: 'sticker', leeches: 'maggots' };

/** Names that are already in use in the sample, or that TypeScript keeps for itself. */
export const TAKEN = new Set('isFresh label leeches Unit units unit days fresh stock canGive rush load import export from function return const let if else for of in new true false null type var class switch case while do try catch throw this void typeof delete default enum'.split(' '));

/** What the agent gets with the first message, before it opens a file. */
export const MAP = `[vein] Map of this project, most relevant files first. Line numbers and callers are computed from the code.
src/units.ts (5 dependents) [changed]
  3: export function isFresh(unit: Unit, days: number): boolean  <- src/fridge.ts, src/ward.ts
  7: export function label(unit: Unit): string  <- src/fridge.ts
  1: export type Unit =
src/rush.ts [changed]
  4: export function rush(units: Unit[]): Unit | undefined
src/van.ts [changed]
  4: export function load(units: Unit[], type: string, count: number): Unit[]
src/ward.ts [changed]
  3: export function canGive(unit: Unit): boolean
src/fridge.ts [changed]
  3: export function stock(units: Unit[]): string[]
src/leeches.ts [changed]
test/units.test.mjs [changed]`;

/** What a search finds, with or without Vein. */
export const MATCHES = `src/fridge.ts:1:import { isFresh, label, type Unit } from "./units.ts";
src/fridge.ts:4:  const fresh = units.filter((unit) => isFresh(unit, 42));
src/units.ts:3:export function isFresh(unit: Unit, days: number): boolean {
src/ward.ts:1:import { isFresh, type Unit } from "./units.ts";
src/ward.ts:4:  return isFresh(unit, 42);`;
/** What Vein adds after the matches. */
export const ANSWER = String.raw`[vein] Answered from the code graph, under C:\bank. isFresh is a function in C:\bank\src\units.ts, line 3.
Read it with: Read(file_path="C:\\bank\\src\\units.ts", offset=3, limit=3)`;
