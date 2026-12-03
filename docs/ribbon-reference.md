# Ribbon reference

Source: https://jesperlandberg.com/ (Jesper Landberg, Awwwards SOTD). The cards Nathan Riley, Casa Di Solare, The Lookback and Client Confessions are that site's featured strip. Shaders live in the Nuxt bundle `/_nuxt/DZyj3ghP.js` (comments name `chunks.js` and `gl/index.js`).

## Geometry

Cards are flat planes whose size and x position come from a DOM row. They sit almost edge to edge. They are not placed on a cylinder and they are not given their own yaw.

Every vertex is then moved by one shared world-space function, `sheet(w)`, so the row is a single surface the slides travel through:

- Depth is an S along world x: `sin(pi * q) * exp(-q^2)`, shifted so the near peak sits left of centre (`SHEET_SHIFT = -0.2`). The middle stays near the layout plane. Nearer parts get larger only because of perspective (camera fov 53.4, z = 41.18), not because the mesh is scaled.
- The surface banks about the ribbon centreline by the slope of that S (`SHEET_BANK = -0.16`). That roll, plus perspective, is what makes the top and bottom edges undulate.
- A small shear (`SHEET_DIAG = 0.03`) tips the whole strip. The extra y-sine (`SHEET_WAVE`) is currently 0.

A vertical wave was tried and rejected in the source comments: it made wavy silhouettes. The outline comes from the depth S seen in perspective.

## Hover

Local, before the model matrix, and only in z:

`p.z -= hover * dent * height * (1 - qx^2) * (1 - qy^2)`

The dome is 1 at the centre and 0 on every edge, so the silhouette does not move and UVs are not displaced. `dent` is about 0.1 of the card height. The fragment shader rebuilds the normal from the same height field and adds a tight specular (`LIGHT_GLOSS` 48, `LIGHT_SPEC` 0.35). Depth test is off; draw order keeps neighbours from z-fighting, and a hovered card does not grow into the one beside it.

## Motion

Scroll is a continuous x offset. Velocity eases back. While moving, the left side rears up (`SHEET_REAR_Y/Z`) and the outer edges twist (`SHEET_VTWIST`). Cards wrapping in pick the curve up through the gaussian tail, so there is no crease.
