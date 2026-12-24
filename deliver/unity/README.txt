Copper 9 land for Unity's terrain (Terrain > Import Raw)

File: copper9-height.r16
Depth: 16 bit, Byte Order: Windows (little endian)
Resolution: 1025 x 1025
Terrain Size: 4096 x 1721.7 x 4096 metres (width x height x length)
Rows run north (z = -2048) to south; tick Flip Vertically if the gate ends up at the south.
The landing spot sits 93.0 m above the terrain's base.

File: copper9-trees.csv (43,512 trees, one per line after the header)
Columns: x, y, z in world metres (x east, z south, the landing at 0, 0; y is the ground under the tree less 0.3 m),
yaw_deg (turn about the up axis), height in metres, width_scale (crown width over a plain tree's), lean_deg and
lean_heading_deg (a small tilt of the whole tree, toward that heading measured from +x toward +z),
kind: spruce, spruce-narrow, fir, fir-broken (snapped crown), pine, pine-open, snag or dead-spruce (both dead).
Trees under 4 m are saplings.
In Unity's terrain space add 2048 to x and z and 93.0 to y; flip z (4096 - z) if you ticked Flip Vertically.
