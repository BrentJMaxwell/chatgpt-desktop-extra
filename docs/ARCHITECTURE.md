# Where a change belongs

Extra prepares a separate desktop copy. The official installation remains the source.
The launchers, build tools and browser have different responsibilities.

| Area | Entry point | Responsibility |
| --- | --- | --- |
| Launch | [extra.py](../extra.py) | Choose a profile, check locks and prepare the cache |
| Archive | [archive.py](../archive.py) | Preserve unchanged bytes and validate the patched archive |
| Recovery | [recovery.py](../recovery.py) and [housekeeping.py](../housekeeping.py) | Explain failures and remove only known, idle builds |
| Model picker | [picker.cjs](../picker.cjs) and [models.js](../ui/models.js) | Locate the native menu at build time and extend it in the browser |
| Appearance | [desktop-extra.js](../ui/desktop-extra.js) | Own the gallery, settings and visible controls |
| Motion | [extra-motion.js](../ui/extra-motion.js) and [extra-scenes.js](../ui/extra-scenes.js) | Schedule frames and resolve artwork |
| Drawing | [extra-draw.js](../ui/extra-draw.js) and [extra-aurora.js](../ui/extra-aurora.js) | Size the drawing surface, shade Northern Lights and retain the Canvas fallback |
| Graphics | [extra-gpu.js](../ui/extra-gpu.js) and [extra-metrics.js](../ui/extra-metrics.js) | Manage graphics contexts and measure playback |
| 3D | [extra-player.js](../ui/extra-player.js) and [extra-world.js](../ui/extra-world.js) | Share one live surface and load the selected environment |
| Environment controls | [extra-environment.js](../ui/extra-environment.js) and [extra-camera.js](../ui/extra-camera.js) | Apply local conditions and camera settings |
| Local scenes | [extra-pack.js](../ui/extra-pack.js) and [extra-store.js](../ui/extra-store.js) | Validate files and save scenes in the profile |
| Distribution | [PKGBUILD](../PKGBUILD) and [assets.mjs](../tools/assets.mjs) | Package the launcher, browser modules and notices |

The launcher calls the archive and picker tools. Keep browser code under `ui/`.
The tools can read this source. Browser modules must never import build tools,
Node.js APIs or remote code. Avoid import cycles. Pass settings into renderers.
Keep file access, process launch and profile checks out of drawing code.

A checkout generates `dist/`. The installed package reads prebuilt files from
`ui/`. Change the source and regenerate. Editing a prepared copy loses the fix on update.
