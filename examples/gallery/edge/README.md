# An edge site: a regional office's comms room

The room a 150-person office keeps its network and its few servers in:
three racks, two internet lines, a floor-standing UPS. Every name is
fictional; the room follows the common small-site pattern.

| File | What it is |
|---|---|
| `comms-room.dc` | the room: 3 racks, 123 elements, 50 cables |

```sh
python3 -m http.server 8000
# then open:
#   http://localhost:8000/?layout=examples/gallery/edge/comms-room.dc&view=plan
```

## How it is built

- **R1, carriers and core.** Two internet lines (a fibre service and a
  cellular backup), each with its provider's router; a pair of firewalls in
  high availability; two core switches meshed together; and the fibre panel
  to the floor closets.
- **R2, servers.** Two server switches, three virtualisation hosts, a
  small all-flash storage array on iSCSI, a backup appliance and a console
  drawer.
- **R3, desk patching.** Three 48-port patch panels, each with its access
  switch (1G, with power over Ethernet for the phones, cameras and
  wireless access points) directly under it and a cable manager under that,
  so each desk's lead is a short jumper.
- **Every U is accounted for**: what is not equipment is a blanking panel or
  a cable manager, as it should be in a rack cooled front to back.
- **The room.** A 600 mm tile grid, as a raised floor or a painted slab
  would have; racks 600 x 1000 mm, two tiles deep, side by side facing the
  door, with working space kept clear in front of them. Cooling is two
  wall-mounted split units, named on the floor where they hang. A 10 kVA
  UPS stands beside the racks and carries everything through a short
  outage (about 18 minutes at this load).

## What to look at

- **The plan view** (`&view=plan`, or **P**): the room to scale, the door,
  the UPS on the floor, and the clear space in front of the racks.
- **From the front**: each rack's devices in their slots, and R3's panels
  interleaved with the access switches.
- **The networks**: the internet lines, the core, the access uplinks, the
  server and iSCSI networks, the management ports, and the power from the
  UPS.
- **Colour by role** (`&colorby=role`): network, compute, storage, power.
