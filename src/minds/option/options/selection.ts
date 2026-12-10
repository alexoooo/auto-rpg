import { skillName, type Varied } from "../../../skills/framework/variations.ts";
import type { Service } from "../../../skills/framework/intent.ts";
import type { PartConfig } from "../../../parts/parts.ts";
import type { Option } from "../contract/option.ts";

/**
 * **`option` by the skill of `service` that `config` names**: each step asks that skill of its
 * service (`Intent.skills`), and it and its sites are named after it, so the same Option by two of
 * a service's skills is two Options at two sites. Every other member is `option`'s own: its
 * state, its targets, and its model, the same function, so Options made on one model still share
 * it in a search (`SearchSpace`).
 */
export function choosingSkill(option: Option, config: PartConfig & Varied, service: Service): Option {
  const name = skillName(config);
  return {
    kind: option.kind, state: option.state, targets: option.targets, rest: option.rest, open: option.open,
    name: (target) => `${option.name(target)} (${name})`,
    entry: option.entry, bound: option.bound, status: option.status, begin: option.begin, end: option.end,
    model: option.model, reads: option.reads, rate: option.rate,
    sites: option.sites && option.sites.map((site) => ({ name: `${site.name} (${name})`, spot: site.spot })),
    step(now, dt) {
      const { asked, holds } = option.step(now, dt);
      return { asked: { ...asked, skills: { ...asked.skills, [service]: name } }, holds };
    },
  };
}
