/**
 * **What a run reads of the repository**: the modules and files a module loads, followed from
 * its entries file by file. Shared by the build identity (`build-identity.mjs`), the hub's key of
 * what a look reads (`hub/skill.mjs`) and a bank's game (`research/minds/record.mjs`), so each is
 * moved by what its run reads and by nothing else. Loads nothing it reads: no side effect.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { parseSource, visitSyntax } from "./syntax.mjs";

/** The modules: the files whose imports are read. */
export const CODE = /\.(m?ts|m?js)$/;

/** Whether a node is `import.meta.url`. */
const isMetaUrl = (node) => node?.type === "MemberExpression" && node.object.type === "MetaProperty"
  && node.object.meta.name === "import" && node.property.type === "Identifier" && node.property.name === "url";

/** A literal string's value, or null. */
const literal = (node) => node?.type === "StringLiteral" ? node.value
  : node?.type === "TemplateLiteral" && node.expressions.length === 0 ? node.quasis[0].value.cooked : null;

/**
 * **What module `file` (its source `text`) reads**, read from its syntax, each relative specifier
 * resolved to a path from the root: `imports` what it loads as it loads (static imports, re-exports
 * and side-effect imports; an `import type` or `export type` left out, and an import of types alone
 * by name kept, which Node loads), `loads` the literal `import()`s it may load later, `urls` the
 * literal paths it names against its own address (`new URL("./x", import.meta.url)`: a worker, a
 * data asset, a hook; a folder among them), and `computed` how many `import()`s name no literal. A
 * bare specifier is a package's, which the lockfile names.
 */
export function importsOf(file, text) {
  const imports = [], loads = [], urls = [];
  let computed = 0;
  const at = (specifier) => posix.normalize(posix.join(posix.dirname(file), specifier.replace(/\?.*$/, "")));
  visitSyntax(parseSource(file, text), (node) => {
    if (node.type === "ImportDeclaration" || ["ExportNamedDeclaration", "ExportAllDeclaration"].includes(node.type) && node.source) {
      if (node.importKind !== "type" && node.exportKind !== "type" && node.source.value.startsWith(".")) imports.push(at(node.source.value));
    } else if (node.type === "ImportExpression") {
      const value = literal(node.source);
      if (value === null) computed++;
      else if (value.startsWith(".")) loads.push(at(value));
    } else if ((node.type === "NewExpression" || node.type === "CallExpression") && isMetaUrl(node.arguments[1])) {
      const value = literal(node.arguments[0]);
      if (value?.startsWith(".")) urls.push(at(value));
    }
  });
  const unique = (paths) => [...new Set(paths)].sort();
  return { imports: unique(imports), loads: unique(loads), urls: unique(urls), computed };
}

/**
 * **The closure of `entries`**: each file and every file it reads (`importsOf`), followed. `readOf`
 * gives a file's reading (`importsOf`'s, or nothing to follow for a file no module) and null for no
 * file. Refused for a module that imports what it names by no literal, or imports no file; a url
 * naming no file (a folder) is left out.
 */
export function closureOf(entries, readOf) {
  const closure = new Set(), stack = entries.map((file) => ({ file, from: null }));
  while (stack.length > 0) {
    const { file, from, url } = stack.pop();
    if (closure.has(file)) continue;
    const read = readOf(file);
    if (read === null) { if (url) continue; throw new Error(`${file} is in a closure and is no file${from ? ` (${from} imports it)` : ""}`); }
    if (read.computed > 0) throw new Error(`${file} imports a module it names by no literal, so its closure cannot be read`);
    closure.add(file);
    stack.push(...[...read.imports ?? [], ...read.loads ?? []].map((next) => ({ file: next, from: file })), ...(read.urls ?? []).map((next) => ({ file: next, from: file, url: true })));
  }
  return closure;
}

/** What every run plays besides its closure: the lockfile, the vendored solver and the installed one. */
export const RUNTIME = (file) => file === "package-lock.json" || file.startsWith("vendor/rapier/") || file.startsWith("node_modules/@dimforge/");

/** A file's reading (`closureOf`'s `readOf`) from the working tree at `root`: null for no file. */
export const filesAt = (root) => (file) => {
  const path = join(root, file);
  if (!existsSync(path) || !statSync(path).isFile()) return null;
  return CODE.test(file) ? importsOf(file, readFileSync(path, "utf8")) : {};
};
