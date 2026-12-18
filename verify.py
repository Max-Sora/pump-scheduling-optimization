import csv
from pathlib import Path


def rows(name):
    with open(name, newline='', encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))


from src.pump import cases, compare, read, check_optimality

reference = rows('reports/metrics.csv')
assert len(reference)==10
for name, c, d in cases(*read()):
    plans, metrics = compare(c, d)
    check_optimality(c, d, plans['dispatch'])
    for r in metrics:
        ref = next(v for v in reference if v['scenario']==name and v['plan']==r['plan'])
        for key in ['cost_USD','volume_m3','energy_kWh','end_m3','peak_kW']:
            assert abs(float(ref[key])-r[key])<1e-6
    saving = 100*(1-metrics[1]['cost_USD']/metrics[0]['cost_USD'])
    if abs(saving)<1e-8: saving = 0.0
    print(f"{name}: {saving:.2f}% lower cost, {metrics[1]['energy_kWh']:.3f} kWh")
