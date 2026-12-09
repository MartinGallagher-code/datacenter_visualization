# A single rack: a small office's whole IT

The one rack a 30-person office (or a well-equipped homelab) keeps in a
cupboard: the internet line, a firewall, the switch every desk is patched
to, two virtualisation hosts, a NAS, a backup server, and the UPS under
them.

| File | What it is |
|---|---|
| `rack.dc` | the rack: 40 elements, 22 cables |

```sh
python3 -m http.server 8000
# then open:
#   http://localhost:8000/?layout=examples/gallery/single-rack/rack.dc
```

## How it is built

The usual small-business layout, from the bottom up:

- **Power** at the bottom, where the weight is: a 3 kVA UPS and its battery
  pack. Two vertical PDUs on the rack's sides (0U) are fed from it; they
  take no U, so they are written on the rack's line.
- **Storage and compute** above it: an eight-bay NAS, two virtualisation
  hosts, a backup server and a console drawer.
- **Room to grow**: fifteen U of blanking panels, which keep the cold air at
  the front, where the equipment draws it in.
- **The network** at the top, where the cables from the desks come in: the
  provider's fibre terminal on a shelf, two 24-port patch panels either side
  of the 48-port access switch with a cable manager between each, so every
  desk's lead is a short jumper; the firewall and the provider's router at
  the very top.

Every one of the 42 U is something: equipment, a blanking panel or a cable
manager.

## What to look at

- **The rack from the front**: every U from 1 to 42, with its name.
- **Colour by role** (`&colorby=role`): the network, compute, storage and
  power layers.
- **The networks**: the internet line to the firewall; the office LAN (the
  switch's four 10G ports to the firewall, the two hosts and the NAS, and a
  1G port to the backup server); 10G storage between the servers and the
  NAS; each server's and the UPS's management port; the patching; and
  every device's power from the UPS.
- **Click a server**: the inspector gives its model, its cores and memory,
  and what its cables carry.
