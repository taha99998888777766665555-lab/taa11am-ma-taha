# islands_house_v2 (CANDIDATE, experimental branch islands-house-v2-20261203)

Source: three JPEGs supplied by the owner on 2026-12-03 (`originals/`): closed (IMG_2258), empty doorway (IMG_2260), open OUTWARD (IMG_2264). Main relayed that the owner approved them visually as candidates; that relay is provenance only. Origin: the owner's own package (09:48 on 2026-12-03, from his chat), per main's relay; treated as answered. The image tool's commercial terms were not stated in that relay and stay with the existing open decision on AI-tool terms. Not a final-art approval; no generation was done by us.

The JPEGs have no alpha (white background). All transparency here is computed by `layers.py` (flood-fill of the white border, 3 px erosion, edge colour decontamination) and `extract.py` (arch-shaped opening mask for the closed leaves, difference mask for the open leaves). Re-run both from this folder: outputs are byte-identical to the committed PNGs (checked with cmp).

Layers (source px, 1200x896 canvas, manifest.json):
- house_body.png: empty-doorway house, alpha. Never replaced during motion.
- leafL/R_closed.png: cut from the closed image, arch opening x683..827, apex y530, bottom y774, seam x755.
- leafL/R_open.png: cut from the open image, outward pose (L x554..681, R x827..959).

Motion (harness): closed leaves rotate about their hinge edges outward until edge-on (0.8 s), then the open leaves unfold from the same hinges (0.8 s). Reverse on reset.

Measured fit (executed offline, python): closed leaf outer edges vs opening: L 0, R +1 px; seam 755 = 755; open hinge edges vs opening: L -2, R 0 px. Body alpha: corners 0, 506554 transparent / 562062 opaque / 6584 semi-transparent px; near-white pixels left on the 4 px rim: 4 of 13248. Closed-vs-empty originals differ outside the door area only along edges (6518 px of 1.07 M above 25/255, softness difference between the images), none in flat areas.
Known limits: faint ringing at the open-leaf outer edges, small concave-corner specks; house body still has the owner image's own softness at world scale 0.52 (image 1200 px displayed 624 px).
