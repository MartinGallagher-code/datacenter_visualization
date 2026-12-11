# A colocation data hall

One hall of a multi-tenant (colocation) data centre, and its meet-me room.
The operator provides the floor, power, cooling and security; each customer
rents a cage of racks, or a single locked cabinet, and fills it with its own
equipment. Every name is fictional, and the customers are named only by
what they do, as an operator's floor plan for visitors would.

| File | What it is |
|---|---|
| `floor.dc` | the hall and the meet-me room: 96 racks, 1,086 elements, 1,460 cables |
| `results.tsv` | one snapshot of the operator's monitoring: each rack's draw, the load on its circuits, and the optical level of each carrier circuit |
| `make-results.py` | writes `results.tsv`, from a fixed seed |

```sh
python3 -m http.server 8000
# then open:
#   http://localhost:8000/?layout=examples/gallery/colocation/floor.dc&results=examples/gallery/colocation/results.tsv&view=plan
```

## How it is built

- **The hall.** 600 x 1200 mm racks on 600 mm tiles, in rows that face each
  other across cold aisles, with hot aisles between their backs. Five CRAH
  units line the top wall; a loading bay ramp takes the corner by the door,
  kept clear. Two power panels feed the rows.
- **Cages.** Each customer's cage holds whole rows on both sides of a cold
  aisle, so it is drawn as a box round its racks and the aisle between
  them, labelled with what the customer does: a regional bank, a video
  streaming company's cache nodes, a software company, an insurer's
  disaster recovery site, a network provider's cloud on-ramp. Inside, each
  cage is cabled as its customer would: servers to a switch in each rack,
  switches up to the cage's own aggregation, and on to its firewalls or
  routers.
- **Single cabinets.** A suite of retail cabinets, one customer each, some
  still free, and a suite of empty space to let.
- **Cross-connects.** Nothing in one cage is cabled to another directly.
  Every connection leaves through the cross-connect panel at the top of a
  rack, runs along the hall's cross-connect tray to the meet-me room (MMR),
  and is patched there, on the operator's six frames, to a carrier, the
  internet exchange, a cloud provider's on-ramp or another customer. The
  68 cross-connects are hidden at first (*Cross-connects to the MMR* in
  Networks), because they would cover the hall. They carry no made-up load
  (`traffic=no`): the patch panels are passive, so the load generator runs
  between the servers, each named for its rack (`E04srv01`).

## What to look at

- **The plan view** (`&view=plan`, or **P**): the cages with their labels,
  the single cabinets, the space to let, the aisles, the CRAHs and the MMR
  drawn as a room of its own.
- **The cross-connects.** Tick *Cross-connects to the MMR*, then pick a
  cage's rack: its cable runs from its panel to a panel on one of the MMR's
  frames, and the frames' cables run on to the carriers.

## What the results show

Each rack has an A and a B circuit of 32 A at 230 V, 7.36 kW each. Either
must be able to carry the whole rack if the other fails, and a breaker is
not run above 80% for long, so a rack should draw no more than 5.9 kW.

| Look at | On | What you should see |
|---|---|---|
| Draw, % of one circuit (CCT) | cage C102, the video streaming cache: racks E11–E14 and H11–H14 | **85 to 90%**, against at most 58% anywhere else. The cage's contract allows 60 kW across its eight racks, and it draws 52 kW, so on paper it is fine; but each rack is full of dense servers, and every one is over the 80% line. If one circuit trips, the other takes the rack's whole load and trips too |
| Rack draw (kW) | the whole hall | **219 kW** across 68 occupied racks, set against the contracted figure of each cage (`customer_kw=` on the cage's line, in the inspector) |
| Carrier receive level (RX) | CAR-B, carrier B's demarcation switch | **−13.0 dBm**, against −3.9 to −6.4 dBm for the other five circuits. A single-mode link like this one stops working at about −14 dBm: a dirty connector or a tight bend on the way in, to be fixed before it fails |

## Regenerating the results

```sh
cd examples/gallery/colocation && python3 make-results.py > results.tsv
```
