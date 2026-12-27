# Boardwalk Blitz assets

The offline build contains the optimized assets in this directory. The character models use walk clips from their source files. The game controls throws, falls and flotation. The palm geometry, Bay City shirt print and boardwalk scene are original.

[Grab3D](https://grab3d.com/) offers the following models under CC0.

- [Man in T-shirt](https://grab3d.com/models/characters/man-in-t-shirt/), [female athlete](https://grab3d.com/models/characters/female-athlete/), [woman](https://grab3d.com/models/characters/woman/), [man](https://grab3d.com/models/characters/man/), [man base character](https://grab3d.com/models/characters/man-base-character/), [woman in sweater](https://grab3d.com/models/characters/woman-in-sweater/)
- [business woman](https://grab3d.com/models/characters/business-woman/), [businessman](https://grab3d.com/models/characters/businessman/), [chef](https://grab3d.com/models/characters/chef/), [construction worker](https://grab3d.com/models/characters/construction-worker/), [elderly man](https://grab3d.com/models/characters/elderly-man/), [elderly woman](https://grab3d.com/models/characters/elderly-woman/)
- [female mechanic](https://grab3d.com/models/characters/female-mechanic/), [fisherman](https://grab3d.com/models/characters/fisherman/), [guitarist](https://grab3d.com/models/characters/guitarist/), [hiker](https://grab3d.com/models/characters/hiker/), [teacher](https://grab3d.com/models/characters/teacher/)
- [Bicycle](https://grab3d.com/models/vehicles/bicycle/), [lifeguard tower](https://grab3d.com/models/buildings/lifeguard-tower/), [park bench](https://grab3d.com/models/furniture/park-bench/)

[Poly Haven](https://polyhaven.com/license) provides the CC0 [sky](https://polyhaven.com/a/kloppenheim_06_puresky), [wood](https://polyhaven.com/a/brown_planks_04), [bark](https://polyhaven.com/a/palm_tree_bark), [sand](https://polyhaven.com/a/damp_beach_sand) and [concrete](https://polyhaven.com/a/concrete_pavement_02).

Run `npm ci`, then `npm run build` to create the standalone HTML file. Run `npm test` with Playwright Chromium installed. To rebuild the asset pack from the public sources, run `node prepare-assets.js` before the build. This optional step needs network access and replaces the optimized assets.

The build generates reduced triangle indices for distant pedestrians. They share the original rig, textures and vertex data. The game starts muted. The four short vocal reactions in `sounds/` were created for Boardwalk Blitz with OpenAI Sound. The browser synthesizes the remaining effects locally.

Run `npm run test:route` with Playwright WebKit installed to play the three-hoop route, check the one-time bonus and verify that the high score survives a restart. Set `WEBKIT_PATH` to select a local Playwright WebKit executable.
