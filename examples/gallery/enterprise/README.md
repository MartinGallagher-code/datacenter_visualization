# An enterprise server room

The server room at a manufacturer's head office, for about 1,500 people:
sixteen racks on a raised floor. Every name is fictional; the room is the
classic raised-floor design.

| File | What it is |
|---|---|
| `server-room.dc` | the room: 16 racks, 123 elements, 311 cables |
| `results.tsv` | a day of the room's monitoring, every four hours: inlet temperature and power per rack, UPS load, CRAC supply and return air |
| `make-results.py` | writes `results.tsv`, from a fixed seed |

```sh
python3 -m http.server 8000
# then open:
#   http://localhost:8000/?layout=examples/gallery/enterprise/server-room.dc&results=examples/gallery/enterprise/results.tsv&view=plan
```

## How it is built

- **What runs here.** Thirty-six virtualisation hosts on a Fibre Channel
  SAN with two fabrics, A and B; four physical database servers; the core
  switches, firewalls and WAN routers; a backup appliance and a tape
  library; the building's security systems (video recorders, door access,
  building management); and a fibre panel for every floor's wiring closet.
- **Cooling.** Two rows of 42U racks face each other across a contained
  cold aisle of perforated tiles. Two downflow CRAC units on the left wall
  blow cold air under the floor and take the warm air back from the hot
  aisles along the walls.
- **Power is 2N.** Two UPS systems, each with its own battery cabinets,
  each feeding one of the two floor PDUs at the ends of each row. Every
  rack has an A and a B feed, so either UPS can be taken down without
  dropping anything.
- **The rest of the room.** A gas suppression system's cylinders in a
  corner, a strip kept clear in front of the UPS line-up for servicing,
  cable trays round the walls overhead and under the floor, and four racks
  still empty.

## What to look at

- **The plan view** (`&view=plan`, or **P**): the contained cold aisle, the
  CRACs, the UPS and battery line-up, the floor PDUs at the row ends, the
  door.
- **The SAN.** Tick only *Fibre Channel SAN* in Networks: every host and the
  storage array go to both FC switches, one per fabric.
- **Power.** *Power, A and B*: the batteries to their UPS, each UPS to its
  floor PDUs, and each rack to the PDU of each feed at its row's ends.

## What the results show

The overlays take the highest reading of the day for each rack, so the
busiest hours show.

| Look at | On | What you should see |
|---|---|---|
| Inlet, top of rack (IN) | R206, the database rack | **29.7 °C**, against 21 to 22 °C for nearly every other rack. Its 4U database servers sit in a rack with no blanking panels, so their own exhaust comes round inside the rack to the top intake. ASHRAE recommends no more than 27 °C. Fit the panels |
| Inlet, top of rack (IN) | R112, at the end of the aisle | **26.0 °C**: the containment door beside it is propped open, and warm air from the hot aisle spills over the top |
| Rack power (KW) | R206 | **8.9 kW** at the peak, the heaviest rack in the room by nearly double, which is why its missing panels matter |
| UPS load (UPS) | UPS-A and UPS-B | about **32%** each at the busiest hour. In a 2N system each UPS must stay under 50%, so that either can carry the whole room alone. There is room to grow |
| CRAC supply and return air | CRAC-1, CRAC-2 | supply about **17.7 °C**, return about **31 °C**: a healthy difference of some 13 °C, which says the containment is mostly doing its job |

## Regenerating the results

```sh
cd examples/gallery/enterprise && python3 make-results.py > results.tsv
```
