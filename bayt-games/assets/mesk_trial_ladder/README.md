# mesk_trial_ladder (EXPERIMENTAL, assembled from existing parts - no new generation)

- ladder_tall_v3.png (160x362): movable ladder prop for the climb flow.
  Assembled 2026-12-03 from `assets/mesk_trial/shared/small/step_front.png` pieces only
  (platform board crop, one step-board crop, two rail strips tiled vertically).
  Contact heights: step tops at 45.25*k world px (k=1..7), platform surface at 362 (top edge).
  The harness quantizes the rendered feet to these heights during up/down; the engine's
  reach math (platform 362, tolerances) is unchanged.
- Status: engineering asset, not visually approved, not commercially cleared.
  Replaces the rejected transparent debug frame (owner 2026-12-03 14:55 directive, via Main).
- ladder_tall_v4.png (200x362): v3 + platform widened to 200 (owner 2026-12-03 15:24: feet must not overhang); same step_front parts only, rails/steps symmetric about centre.
- v1/v2 superseded by v3 (step-end cleanup, tiled rails); v3 superseded by v4; kept only as build history.
