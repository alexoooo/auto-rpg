import type { Network } from "./recovery-network.ts";

/**
 * **Networks stored apart from the JSON that holds them.** Text takes some twenty characters a
 * weight, so a skill's records keep each network in a `.bin` beside their `.json` (`pack`,
 * gzipped), by a name its numbers give it, and the JSON holds that name in its place
 * (`StoredNetwork`): the settings stay read and compared as text, and a network changed is a name
 * changed there.
 */
export interface StoredNetwork {
  readonly stored: string;
}

/** A file's networks, by name. */
type Networks = Readonly<Record<string, Network>>;

const isObject = (value: unknown): value is object => typeof value === "object" && value !== null;

/** `value` with each part of it that `swapped` answers for replaced by its answer, at any depth. */
function replaced(value: unknown, swapped: (part: object) => unknown): unknown {
  if (!isObject(value)) return value;
  const swap = swapped(value);
  if (swap !== undefined) return swap;
  if (Array.isArray(value)) return value.map((part) => replaced(part, swapped));
  return Object.fromEntries(Object.entries(value).map(([key, part]) => [key, replaced(part, swapped)]));
}

/** **`value` with its networks taken out**, each named by `nameOf`, and those networks. */
export function networksApart(
  value: unknown,
  nameOf: (network: Network) => string,
): { readonly value: unknown; readonly networks: Networks } {
  const networks: Record<string, Network> = {};
  const settings = replaced(value, (part) => {
    if (!("layers" in part && "actions" in part)) return undefined;
    const network = part as Network;
    const name = nameOf(network);
    networks[name] = network;
    return { stored: name } satisfies StoredNetwork;
  });
  return { value: settings, networks };
}

/** **`value` with each network it names put back** from `networks`. */
export function networksJoined(value: unknown, networks: unknown): unknown {
  return replaced(value, (part) => {
    if (!("stored" in part)) return undefined;
    const network = (networks as Networks)[(part as StoredNetwork).stored];
    if (!network) throw new Error(`no network ${(part as StoredNetwork).stored} is stored`);
    return network;
  });
}
