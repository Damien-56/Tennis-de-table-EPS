"""Compare JS to the original Python V20 algorithm using real V4 acquisitions."""
import importlib.util
import json
import random
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('reference', root / 'tests/reference/test_moteur_TT_v20.py')
reference = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reference)
catalog = json.loads((root / 'catalog.json').read_text())
families = ['CT', 'SE', 'RE', 'RG', 'PL', 'MO', 'AD', 'EF', 'TA']
rng = random.Random(20261130)
fixtures = []
for cycle, (W, A, L) in enumerate([(12, 3, 5), (10, 4, 6), (8, 5, 7)], 1):
    tar = reference.targets[cycle - 1]
    S, n = sum(tar), sum(t > 0 for t in tar)
    for sample in range(6):
        ids = [item['id'] for item in catalog if rng.random() < .35]
        selected = [item for item in catalog if item['id'] in ids]
        groups = tuple(tuple(item['points'] for item in selected if item['famille'] == f) for f in families)
        totals = list(map(sum, groups))
        T, C = sum(totals), sum(min(t, g) for t, g in zip(totals, tar))
        D = sum(min(1, t / g) ** .7 for t, g in zip(totals, tar) if g) / n
        opponents = [rng.randrange(101) for _ in range(10)]
        R = [0, .2, .5, .7, .9, 1][sample]
        Q = max(-1, min(1, (sum(opponents) / len(opponents) - S) / S))
        final = reference.h(T, C, D, S, W / 2)
        session = reference.envelope(groups, tar, W / 2, L, R, np.array(opponents)) + A * (R + .5 * Q * R * (1 - R))
        fixtures.append(dict(cycle=cycle, ids=ids, opponents=opponents, rankFraction=R, final=final, session=float(session)))
output = root / 'tests/fixtures/engine-python-v20.json'
output.parent.mkdir(exist_ok=True)
output.write_text(json.dumps(fixtures, indent=2) + '\n')
print(f'{len(fixtures)} cross-language fixtures generated from original Python V20.')
