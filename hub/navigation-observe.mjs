// Loaded only by an unrated hub worker. Observe the tested Mind, leaving its opponent alone.
const edits = {
  "src/minds/option/option-mind.ts": [
    ["const read = this.reader.read(this.sight);", "globalThis.meter.begin(this.skills); const read = this.reader.read(this.sight);"],
    ["this.report(chosen.at);", "this.report(chosen.at); globalThis.meter.finish(chosen);"],
  ],
  "src/minds/option/choosers/tree-search.ts": [
    ["export function treeSearch(", "export function treeSearch(root, searched){return globalThis.meter.replay(solve,root,searched);} function solve("],
    ["const edges = top.edges!;", "const edges = top.edges!; globalThis.meter.tree(edges, runs, searched.options);"],
  ],
  "src/minds/option/choosers/leaves.ts": [
    ["if (terms) offered.push(offeredOf(pair.option.kind, pair.option.open, terms));",
      `if (terms) {
        const walk = pair.option.kind==="walk";
        const setting = globalThis.meter.leaf;
        const line = offeredOf(pair.option.kind,pair.option.open,terms);
        if (!(walk && setting==="full-short" && pair.option.name(0).includes("(local-navigation/"))) offered.push(line);
        if (walk && setting==="one-long" && pair.option.name(0).includes("(visibility-navigation/")) offered.push(line);
      }`],
  ],
  "src/minds/option/choosers/space.ts": [
    ["let row = this.models.get(at);", "if (globalThis.meter.live && pair.option.kind === 'walk') globalThis.meter.count.reads++; let row = this.models.get(at);"],
    ["const terms = option.model(at, target, ask);", "if (globalThis.meter.live && option.kind === 'walk') globalThis.meter.count.models++; const terms = option.model(at, target, ask);"],
  ],
  "src/skills/locomotion/local-navigation/index.ts": [
    ["(here, aim, solids, radius, height) =>", "(here, aim, solids, radius, height, router) =>"],
    ["? [{ ...aim }] : []),", "? [{ ...aim }] : globalThis.meter.detour(aim, router)),"],
  ],
  "src/skills/locomotion/shared/navigation/navigation.ts": [
    ["state.route = [...search(here,", "globalThis.meter.route(); state.route = [...search(here,"],
  ],
};
export async function load(url, context, next) {
  const result = await next(url, context);
  for (const [file, pairs] of Object.entries(edits)) {
    if (!url.endsWith("/"+file)) continue;
    let source = typeof result.source === "string" ? result.source : new TextDecoder().decode(result.source);
    for (const [before, after] of pairs) {
      if (source.split(before).length !== 2) throw new Error("Cannot read " + before);
      source = source.replace(before,after);
    }
    return { ...result, source };
  }
  return result;
}
