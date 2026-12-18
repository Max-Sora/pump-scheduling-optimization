# Pump Scheduling Under Time-of-Use Pricing

**Synthetic demand and assumed tariffs.** Shifting pumping away from the five most expensive hours cut the modeled daily charge by 32.82%. Both schedules used 122.843 kWh.

[Visual case study](https://soramax.xyz/hardware/pump/) · [Reproduce](#reproduce) · [Results](#results) · [All hardware projects](https://soramax.xyz/hardware/)

[![Hourly price bars aligned with baseline and optimized flows, showing five peak hours with zero optimized pumping.](docs/images/schedule.svg)](docs/images/schedule.svg)

*The highlighted five-hour price peak lines up with a pause in pumping. Stored water covers the demand.*

## Can pumping cost less at the same energy use?

The baseline pump follows demand each hour. The alternative uses the tank to move pumping into lower-price hours. Both schedules supply 1,127 m³ and finish with the same 200 m³ inventory they started with. That prevents the optimizer from claiming savings by leaving an empty tank.

The [solver](src/pump.py) first minimizes cost, then minimizes peak flow among equally cheap schedules. Check [hourly demand and price](data/day.csv) against the [tank and pump limits](data/station.json). A flat tariff provides a control experiment.

A linear program minimizes the daily energy charge while enforcing hourly water balance, a minimum reserve and pump limits. At fixed head and efficiency, each cubic meter takes 0.109 kWh. The optimizer can change when electricity is purchased, but the volume determines how much is used.

## Results

SciPy HiGHS solved 24 hourly intervals. Base assumptions were 30 m head, 75% combined efficiency, 400 m³ capacity, 80 m³ reserve and 85 m³/h maximum flow. Values below are baseline to optimized.

| Scenario | Cost (USD/day) | Energy each (kWh/day) |
| --- | --- | --- |
| Base | 27.98 → 18.80 | 122.843 |
| Flat tariff | 23.34 → 23.34 | 122.843 |
| Lower efficiency | 32.28 → 21.69 | 141.742 |
| Higher demand | 30.78 → 21.59 | 135.127 |
| Higher head | 33.57 → 22.56 | 147.412 |

[Baseline](raw/nominal_baseline.csv) · [Dispatch](raw/nominal_dispatch.csv) · [Scenario metrics](reports/metrics.csv)

In the base scenario, the modeled bill fell from $27.98 to $18.80. At the end of the high-price period, only 83 m³ remained in the tank, 3 m³ above reserve. Peak hourly average power rose by 1.199 kW, which could matter under a demand charge.

[![Five scenarios with separate paired bars for daily electricity cost and energy consumption.](docs/images/scenarios.svg)](docs/images/scenarios.svg)

*Compare the equal energy bars in each row. A flat tariff also removes the cost advantage.*

## Reproduce

Expect five printed comparisons, including 32.82% for the base day and zero for the flat tariff. The check solves each scenario again and compares cost, energy, volume, final inventory and peak power to the stored metrics within 0.000001 in their respective units.

From the repository root, use an activated Python 3.11.9 environment and Node.js 24.22.0.

~~~sh
python -m pip install -r requirements.txt
python verify.py
node figures.mjs
~~~

[Verification](verify.py) prints results to the terminal. The [plot script](figures.mjs) rebuilds the SVG figures in [docs/images](docs/images).

## What remains open

One synthetic day with assumed tariffs, constant head and fixed efficiency. No field data or utility bills.

Test demand forecast errors and use actual pump curves, meter intervals and tariff rules before evaluating a site. The model excludes cycling limits and demand charges.
