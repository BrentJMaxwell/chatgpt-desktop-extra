# Local 3D scene files

Create a portable scene from **Local scenes → Export**. Import it on another device that runs Extra 0.6.0 or later. Extra does not sync the library.

## Try a model

From a source checkout, run the following commands to generate an original brass orrery. Use a new directory for the results.

```sh
mkdir my-scenes
node tools/sample-scene.cjs my-scenes
```

Choose **Import file** and open `brass-orrery.scene.json` to see it over Orbital Sunrise. Open `brass-orrery.glb` to add it to the current environment. The generator uses local geometry and writes both files without downloading any assets.

## Scene JSON

Use UTF-8. The file limit is 4 MiB plus 8 KiB for settings. The following example is a complete preset.

```json
{
  "format": "chatgpt-extra.scene",
  "version": 1,
  "name": "First light",
  "world": "snow-pines-3d",
  "accent": "#ffb876",
  "environment": {
    "camera": "drift",
    "amount": 30,
    "light": "dawn",
    "weather": "heavy",
    "tint": true
  }
}
```

The format, version, name and world are required. Start the name with a letter or number and use up to 48 characters. The optional accent is a six-digit hex colour. Extra rejects unknown options.

| World | Weather |
| --- | --- |
| `northern-lights-3d`, `snow-pines-3d`, `rainy-city`, `ocean-dusk` | `original`, `clear`, `mist`, `rain`, `snow`, `heavy`, `storm` |
| `cosy-study` | `original`, `clear`, `rain`, `snow`, `storm` |
| `orbital-sunrise`, `tropical-lagoon`, `black-hole`, `molt-run` (Trade Run) | `original` |

The optional environment accepts `camera` (fixed, drift, orbit, push or pointer), integer `amount` from 0 to 100, `weather`, `tint` (boolean) and `light` (original, dawn, day, dusk, night, local or schedule). For a schedule, give different local `sunrise` and `sunset` times in 24-hour HH:MM format. The defaults are 06:00 and 18:00.

The optional `model` is the GLB in standard padded Base64, without a data URI. Only scenes with a model accept an `object`. Choose a `position` (left, centre or right), percentage `size` from 25 to 140, `height` from −40 to 40, `yaw` from −180 to 180 degrees and `spin` (fixed, slow or reverse). Use whole numbers.

## Model subset

Extra reads the binary container and accessor layout in the [Khronos glTF 2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html). It supports a subset for small background objects.

- Use one scene with up to 96 nodes, 16 levels, 48 meshes, 48 primitives and 48 solid, opaque materials.
- Export an uncompressed GLB up to 3 MiB, with one JSON chunk up to 256 KiB and one embedded binary buffer. Keep each of the accessor and buffer view counts at or below 256.
- Use triangle meshes with 32-bit float positions. Normals are optional. Extra can read a first set of float UV coordinates but does not render textures. Use unsigned 8-, 16- or 32-bit indices, or omit indices.
- Use up to 65,000 vertices and 60,000 triangles across all instances. Extra also checks finite coordinates, bounds and surface area. Remove hidden, stacked and unused geometry.
- Use solid base colours, metal, roughness and optional emission. Remove textures, vertex colours, animation, skins, cameras, extras and extensions. Bake lighting into material colours if needed. The result uses Extra’s lighting.

## Library integrity

IndexedDB stores records under random IDs. A unique name index and the capacity check protect a single transaction. The view switches after commit. A confirmation names one record ID. Reload the list after an uncertain outcome before repeating a change.

The bounded [TLA+ model](../tools/Library.tla) covers two clients, two available slots, same-name collisions, a rejected input, completion, cancellation, stale removal and reopening. Run `tlc Library.tla` in `tools` with [the configuration](../tools/Library.cfg). The model assumes unique record IDs. Browser tests exercise the actual database and quota behaviour.
