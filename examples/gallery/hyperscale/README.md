# A hyperscale cloud hall

Data hall 2 of a cloud provider's building: six pods of 52 racks either side
of a walkway, 5,040 compute servers, 48 storage racks, and a network row for
the spine planes and the edge routers. About 3 MW of IT load. Every name is
fictional; the design follows what the largest cloud operators and the Open
Compute Project have published about how they build.

| File | What it is |
|---|---|
| `hall.dc` | the hall: 318 racks, 6,243 elements, 7,996 cables |
| `results.tsv` | the afternoon peak: inlet temperature and power for every rack, and each fan wall's speed |
| `make-results.py` | writes `results.tsv`, from a fixed seed |

```sh
python3 -m http.server 8000
# then open:
#   http://localhost:8000/?layout=examples/gallery/hyperscale/hall.dc&results=examples/gallery/hyperscale/results.tsv&view=plan
```

## How it is built

- **Racks.** 48U, 600 x 1200 mm, two 600 mm tiles deep. A compute rack is
  twenty 2U servers and a rack switch at the top; a storage rack is two
  storage heads and eight 60-disk shelves, each shelf cabled to both heads.
  Each pod row has a network rack at its walkway end for two of the pod's
  four fabric switches.
- **The fabric** is a Clos network in three tiers, the shape the operators
  publish:
  - every rack switch has four 100G uplinks, one to each of its pod's
    fabric switches (leaf to spine);
  - fabric switch *n* of every pod goes to the four spine switches of plane
    *n*, twice each, and to no other plane (spine to super-spine);
  - every spine switch goes to all four edge routers.
  The spine switches use 16 of their 64 ports: the rest would go to the
  pods of the building's other halls.
- **Cooling.** Hot-aisle containment: the backs of each pod's two rows face
  each other across a closed-in aisle, and the rest of the hall is the cold
  side. Fan walls along both end walls blow cool air in; the hot air rises
  from the contained aisles into the ceiling plenum and goes back to them.
- **Power.** Every rack has two feeds, A and B, from the two remote power
  panels (RPPs) at the end of its row, each panel fed from a different UPS.
- **The building.** Its columns stand in the walkway and in the strips
  along the end walls, and the doors are at either end of the walkway.

## What to look at

- **The plan view** (`&view=plan`, or **P**): the six pods, each a box round
  its two rows; the contained hot aisles; the walkway; the fan walls; the
  network row along the bottom wall.
- **The fabric.** Tick only *Rack to fabric* in Networks and pick a rack
  switch: four cables, to the fabric switches in its pod's two network
  racks. Then only *Fabric to spine*: each pod's plane-1 switch goes to the
  plane-1 rack in the network row, and so on.
- **Power.** *Power, A and B*: two dashed feeds to every rack.

## What the results show

| Look at | On | What you should see |
|---|---|---|
| Rack inlet temperature (IN) | the west end of pod 2: racks K05–K09 and P05–P09 | **27.7 to 33.2 °C**, against about 23 to 25 °C everywhere else. The door at that end of pod 2's hot aisle has been propped open, so hot air spills into the cold side and the racks nearest the door breathe it. ASHRAE's recommended limit is 27 °C. The effect fades along the row, and by K12 it has all but gone |
| Fan wall speed (FAN) | fan walls W3 and W4 | **91–93%**, against 54–62% for the other twelve. They face that end of pod 2, and are working to make up for the leak. Fans running hard in one place are often the first sign of a containment problem |
| Rack power (kW) | rack H50, in pod 4 | **0.3 kW**, against about 11 kW for the compute racks round it. Its servers have been taken out to be replaced, and only its rack switch is on |
| Rack power (kW) | any storage rack (the four at each row's outer end) | about **5 kW**: disks draw much less than compute |

Each pod's box carries the hottest of its racks along its top edge, so pod
2's is red from across the hall while the other five stay green.

## Regenerating the results

```sh
cd examples/gallery/hyperscale && python3 make-results.py > results.tsv
```
