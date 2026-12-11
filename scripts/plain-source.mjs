/**
 * **The scan that keeps cleaned source plain.** In each folder of its list (`PLAIN`) it reads the
 * parsed source and refuses:
 *
 * - a line longer than `LINE` characters;
 * - two statements on one line (two members of one block, one case or one class body, the
 *   second begun on the line the first ends on);
 * - a declaration of two names (`const a = 1, b = 2`), but for the head of a `for` loop, which
 *   has nowhere else to declare its counters;
 * - `ReturnType<typeof …>`: what a function makes has a declared type of its own;
 * - `as unknown as`: a cast a type could carry is that type.
 *
 * A folder joins the list in the commit that cleans it, and never leaves. A file of dense
 * numerics or tables that is kept as it is is named in `KEPT` with why and the rules it is let
 * off; the two casts are let off nowhere.
 *
 *   node scripts/plain-source.mjs [<folder or file>...]
 *
 * With no argument it scans the list; with arguments, those paths, listed or not, so a folder can
 * be read before it joins. It prints each fault and exits 1 if there is one.
 *
 * What it cannot see: a name that says nothing, a comment that does not say what the thing is,
 * and two expressions joined by a comma or `&&` to stand for two statements.
 */
import fs from "node:fs";
import path from "node:path";
import { parseSource, visitSyntax } from "./syntax.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");

/** The longest line, in characters. */
export const LINE = 140;

/** The folders held plain, each a path from the repository's root ending in a slash. */
export const PLAIN = Object.freeze([
  "src/app/",
  "src/combat/",
  "src/control/",
  "src/core/",
  "src/entrants/",
  "src/evaluation/back-step/",
  "src/evaluation/baseline/",
  "src/evaluation/court/",
  "src/evaluation/cover/",
  "src/evaluation/crowd/",
  "src/evaluation/crypt-clear/",
  "src/evaluation/locomotion/",
  "src/evaluation/match/",
  "src/evaluation/rise/",
  "src/evaluation/rising-target/",
  "src/evaluation/scorecard/",
  "src/evaluation/stand/",
  "src/evaluation/strike/",
  "src/evaluation/table/",
  "src/evaluation/tournament/",
  "src/evaluation/travel/",
  "src/evaluation/unseen/",
  "src/evaluation/way-up/",
  "src/game/",
  "src/minds/catalog/",
  "src/minds/command/",
  "src/minds/option/",
  "src/minds/seat/",
  "src/parts/",
  "src/skills/",
]);

/** The rules a kept file may be let off: its lines' length, its statements a line, its names a declaration. */
const SHAPE_RULES = Object.freeze(["line", "statement", "names"]);

/**
 * The files kept dense inside a plain folder, each with the rules it is let off (`SHAPE_RULES`)
 * and why.
 */
export const KEPT = Object.freeze({});

/** Every TypeScript file under `roots` (folders or files, as paths from `root`), each as its path and its source. */
export function plainSources(roots = PLAIN, root = ROOT) {
  const files = [];
  const walk = (at) => {
    const full = path.join(root, at);
    if (!fs.statSync(full).isDirectory()) {
      if (at.endsWith(".ts") && !at.endsWith(".d.ts")) files.push([at, fs.readFileSync(full, "utf8")]);
      return;
    }
    for (const name of fs.readdirSync(full).sort()) walk(path.posix.join(at, name));
  };
  for (const one of roots) walk(one.replaceAll("\\", "/").replace(/\/$/, ""));
  return files;
}

/** The lists whose members are statements: a block's, a case's and a class's. */
const membersOf = (node) => {
  switch (node.type) {
    case "Program":
    case "BlockStatement":
    case "StaticBlock":
    case "TSModuleBlock":
    case "ClassBody":
    case "TSInterfaceBody":
      return node.body;
    case "SwitchCase":
      return node.consequent;
    default:
      return null;
  }
};

/** Whether `node` is `ReturnType<typeof …>`. */
const isReturnTypeOfValue = (node) => node.type === "TSTypeReference"
  && node.typeName.type === "Identifier" && node.typeName.name === "ReturnType"
  && (node.typeParameters ?? node.typeArguments)?.params[0]?.type === "TSTypeQuery";

/** Whether `node` is `… as unknown as …`. */
const isCastThroughUnknown = (node) => node.type === "TSAsExpression"
  && node.expression.type === "TSAsExpression" && node.expression.typeAnnotation.type === "TSUnknownKeyword";

/**
 * **What breaks the rules in `files`** (each a path and its source): one sentence a fault, naming
 * the file and the line, in the order of the files and, within one, of the rules above.
 */
export function plainScan(files, kept = KEPT) {
  const faults = [];
  for (const [file, source] of files) {
    const letOff = new Set(kept[file]?.rules ?? []);
    const found = [];
    const fault = (line, rule, says) => {
      if (!letOff.has(rule)) found.push({ line, says });
    };

    source.split(/\r?\n/).forEach((text, k) => {
      if (text.length > LINE) fault(k + 1, "line", `a line of ${text.length} characters`);
    });

    visitSyntax(parseSource(file, source), (node, parent) => {
      const members = membersOf(node);
      if (members) {
        for (let k = 1; k < members.length; k++) {
          const line = members[k].loc.start.line;
          if (line === members[k - 1].loc.end.line) fault(line, "statement", "two statements on one line");
        }
      }
      if (node.type === "VariableDeclaration" && node.declarations.length > 1 && !(parent?.type === "ForStatement" && parent.init === node)) {
        fault(node.loc.start.line, "names", `one declaration of ${node.declarations.length} names`);
      }
      if (isReturnTypeOfValue(node)) fault(node.loc.start.line, "type", "ReturnType<typeof …> in place of a declared type");
      if (isCastThroughUnknown(node)) fault(node.loc.start.line, "cast", "a cast through unknown");
    });

    // One sentence a line and a fault: a line that breaks one rule several times is named once for it.
    const said = new Set();
    for (const { line, says } of found.sort((a, b) => a.line - b.line)) {
      const sentence = `${file}:${line} ${says}`;
      if (!said.has(sentence)) faults.push(sentence);
      said.add(sentence);
    }
  }
  return faults;
}

/** What is wrong with the list itself: a kept file outside every listed folder, or let off a rule that is no shape rule. */
export function plainListFaults(plain = PLAIN, kept = KEPT) {
  const faults = [];
  for (const [file, { rules, why }] of Object.entries(kept)) {
    if (!plain.some((folder) => file.startsWith(folder))) faults.push(`${file} is kept dense in no plain folder`);
    if (!why) faults.push(`${file} is kept dense with no reason`);
    for (const rule of rules) if (!SHAPE_RULES.includes(rule)) faults.push(`${file} cannot be let off "${rule}"`);
  }
  return faults;
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) {
  const roots = process.argv.slice(2);
  const faults = [...plainListFaults(), ...plainScan(plainSources(roots.length ? roots : PLAIN))];
  for (const fault of faults) console.log(fault);
  console.log(`${faults.length} faults`);
  process.exit(faults.length ? 1 : 0);
}
