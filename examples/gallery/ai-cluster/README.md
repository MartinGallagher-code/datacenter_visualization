# An AI training cluster

One hall built for training large models: 1,024 GPUs in 128 eight-GPU
servers, liquid-cooled, on a rail-optimised compute fabric that is kept
apart from the front-end network. About 1.7 MW of IT load in 32 GPU racks.
Every name is fictional; the design is the scalable-unit, rail-optimised one
widely published for clusters of this kind.

| File | What it is |
|---|---|
| `hall.dc` | the hall: 43 racks, 306 elements, 2,681 cables |
| `results.tsv` | day 3 of a training run: GPU temperature, rack power, CDU supply temperature, link errors |
| `make-results.py` | writes `results.tsv`, from a fixed seed |

```sh
python3 -m http.server 8000
# then open:
#   http://localhost:8000/?layout=examples/gallery/ai-cluster/hall.dc&results=examples/gallery/ai-cluster/results.tsv&view=plan
```

## How it is built

- **Scalable units (SUs).** Four of them, each a row of eight GPU racks
  with a network rack in the middle and a coolant distribution unit (CDU)
  at each end. A GPU rack holds four 4U servers of eight GPUs each: about
  54 kW, far beyond what air can take away, so the GPUs are cooled by
  liquid piped from the row's two CDUs.
- **The compute fabric** is rail-optimised. Each server has eight 400G
  NICs, one per GPU. NIC 1 of every server in an SU goes to that SU's rail
  1 leaf, NIC 2 to rail 2, and so on, so GPUs of the same rank in different
  servers are one switch apart. Each 64-port leaf has 32 ports down and 32
  up, two to each of the 16 spines: the fabric is non-blocking.
- **The front end** is a separate network: two 200G ports a server, to two
  front-end leaves per SU, and on to the storage nodes and the border
  routers. Training traffic never shares a link with it.
- **Management** is 1G to a switch at the top of every rack.
- **The floor.** 600 x 1200 mm racks on 600 mm tiles, rows facing each
  other across cold aisles with the hot aisles between their backs. The
  spines, the storage and the border routers are in the core row along the
  bottom.

The switch and server datasheets are written as `model` lines, so the
viewer checks every device's port count against the cables the rules make.
They all fit, which is the point: a leaf's 64 ports are exactly 32 servers
and 32 spine links.

## What to look at

- **The plan view** (`&view=plan`, or **P**): the four SUs, each with its
  network rack in the middle and a CDU at each end; the core row at the
  bottom.
- **The rails.** Tick only *Compute fabric* in Networks and pick a GPU
  server: its eight cables go to the eight rail leaves in its own row.
  Pick two servers in different rows: the route between them crosses one
  spine.
- **The cooling.** *Liquid cooling* draws each CDU's pipework to the GPU
  racks in its row.

## What the results show

| Look at | On | What you should see |
|---|---|---|
| CDU supply temperature (SUP) | CDU-M2, CDU 2 of SU 3 | **31.8 °C**, against about 25 °C for the other seven. One of its pumps has failed and the standby has not taken over, so it sends its coolant out warm |
| Hottest GPU (GPU) | every server in SU 3 (gpu065 to gpu096) | **75 to 81 °C**, against 67 to 71 °C elsewhere. Both of a row's CDUs feed every rack in it, so one warm CDU warms the whole row, not just the racks nearest it. They are still below the point where the GPUs slow themselves down, which is why it has not been noticed |
| Uncorrectable link errors (ERR) | gpu042, in rack H06 | **18,734**, against 0 to 4 for every other server. A 400G transceiver on its rail 5 NIC is failing. The scheduler drained the server, so its GPUs are idle at 38 °C |
| Rack power (kW) | rack H06 | **41 kW**, against 53 to 55 kW for the other GPU racks: the drained server is drawing almost nothing |

The errors are the story worth knowing. A single failing link in a
rail-optimised fabric slows every collective operation of the job, on all
1,024 GPUs, to the pace of that one link, so a training run's speed
depends on the worst link in it, not the average.

## Regenerating the results

```sh
cd examples/gallery/ai-cluster && python3 make-results.py > results.tsv
```
