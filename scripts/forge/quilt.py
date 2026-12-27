"""A map that repeats, grown from a few small pictures of one stuff: laid in patches, each cut to its neighbours along the line where they differ least."""
import numpy as np


def seam(differ):
    """For each row of `differ`, how much of a patch shows at each column: none on the near side of the cheapest way down, all beyond it."""
    cost = differ.copy()
    for r in range(1, len(cost)):
        before = np.pad(cost[r - 1], 1, constant_values=np.inf)
        cost[r] += np.minimum(np.minimum(before[:-2], before[1:-1]), before[2:])
    at = int(np.argmin(cost[-1]))
    shown = np.zeros_like(cost)
    for r in range(len(cost) - 1, -1, -1):
        if r < len(cost) - 1:
            low = max(at - 1, 0)
            at = low + int(np.argmin(cost[r, low:at + 2]))
        # Two texels' blend hides the cut itself.
        shown[r] = np.clip((np.arange(cost.shape[1]) - at + 1.5) / 3, 0, 1)
    return shown


def grown(pictures, count, patch, overlap, seed, tries=1500):
    """A map of `count` patches a side, each `patch` texels wide and lapping the next by `overlap`, from `pictures` (n, side, side, channels)."""
    rng = np.random.default_rng(seed)
    step = patch - overlap
    side = count * step
    out, laid = np.zeros((side, side, pictures.shape[3])), np.zeros((side, side), dtype=bool)
    most = pictures.shape[1] - patch
    for row in range(count):
        for column in range(count):
            place = np.ix_((row * step + np.arange(patch)) % side, (column * step + np.arange(patch)) % side)
            here, known = out[place], laid[place]
            picks = np.stack([rng.integers(len(pictures), size=tries), *rng.integers(most + 1, size=(2, tries))], axis=1)
            cuts = [pictures[n, y:y + patch, x:x + patch] for n, y, x in picks]
            apart = [np.sum(((c - here) ** 2)[known]) for c in cuts]
            # Of those that fit best, any: the best alone would be laid again and again.
            new = cuts[rng.choice(np.argsort(apart)[:12])] if known.any() else cuts[0]
            differ, shown = np.sum((new - here) ** 2, axis=2), np.ones((patch, patch))
            if known[overlap:-overlap, 0].all():
                shown[:, :overlap] = np.minimum(shown[:, :overlap], seam(differ[:, :overlap]))
            if known[overlap:-overlap, -1].all():
                shown[:, -overlap:] = np.minimum(shown[:, -overlap:], seam(differ[:, :-overlap - 1:-1])[:, ::-1])
            if known[0, overlap:-overlap].all():
                shown[:overlap] = np.minimum(shown[:overlap], seam(differ[:overlap].T).T)
            if known[-1, overlap:-overlap].all():
                shown[-overlap:] = np.minimum(shown[-overlap:], seam(differ[:-overlap - 1:-1].T).T[::-1])
            shown = np.where(known, shown, 1)[:, :, None]
            out[place] = here * (1 - shown) + new * shown
            laid[place] = True
    return out
