# Theme credits

The colour data and the Scenes and Linux backdrops are adapted from [Claude Desktop Extra v19.9903.1-5](https://github.com/patrickjaja/claude-desktop-extra/tree/8dad373dd8830f3405fa670427f0c667e7e29616) by Patrick Jaja. See [the MIT licence](licenses/Claude-Desktop-Extra.txt). Community colours originate from [Noctalia community palettes](https://github.com/noctalia-dev/community-palettes).

The first 20 imported Scenes use Anthropic's theme-examples artwork under [Apache 2.0](licenses/Apache-2.0.txt). This port exports SVGs, isolates styles and controls playback in the Extra picker. Colour values are mapped to ChatGPT's interface. Gaming themes use new motion artwork. No bundled game art, spinners or Ark Hangar character images are included.

[Hex Bloom and Hex Pulse](ui/extra-hex.js) are original works inspired by the Software Combined homepage. The Canvas and [WebGL2](ui/extra-hex-gpu.js) versions use the project's [MIT licence](LICENSE) and include no website code or assets.

To refresh the data, review the upstream checkout and run `node tools/import-themes.cjs /path/to/reviewed/checkout`. This command runs the upstream scene generator locally. Inspect changes to the generated data before packaging.

## 3D rendering

The 3D scenes use an offline subset of [Three.js r187](https://github.com/mrdoob/three.js/tree/r187), released under the [MIT licence](licenses/three.txt). All models and textures load offline.

The Trade Run crew, passing ships, asteroid, canopy and console started as original ImageGen studies. Tripo v3.1 generated the models. Tripo v3.0 remeshed each model and baked in surface detail. We imported the results into Blender and packed the geometry and texture maps into [extra-mantle.js](ui/extra-mantle.js) for the pilot and [extra-flight.js](ui/extra-flight.js) for the co-pilot. [extra-cargo.js](ui/extra-cargo.js) contains the Brass Nautilus, Ribbon Ray, Lantern Orchard and Rift asteroid. [extra-fittings.js](ui/extra-fittings.js) contains the reshaped canopy and console. Extra supplies the live instruments, animation, gloves and radar tentacle. See section 5.2 of [Tripo’s terms](https://www.tripo3d.ai/terms) for the rights that apply to generated models.

The pilot’s moving eyes and the navigator’s [face and visor](ui/extra-portrait.js) use original geometry and shaders under the project’s [MIT licence](LICENSE).

Run these commands from the project root with Node.js, npm, OpenSSL and tar.
The local link preserves the licence comment layout in the release build.
The tools and extracted sources stay in a temporary directory.

```sh
(
  set -eu
  root=$PWD
  cd "$(mktemp -d)"
  mkdir tools
  cp "$root/tools/three-entry.mjs" tools/
  npm install --prefix . --ignore-scripts --no-save --no-package-lock esbuild@0.28.2
  npm pack --ignore-scripts three@0.187.0
  expected='Qiu7R+Cmh8CstZsY1uJOSWnVlfo7ZtNLV7mF8Jltk3LB3AtDu9cRZlcnRKkAk8Y4z6KKw35z7Y7Urd7jWY8etA=='
  test "$(openssl dgst -sha512 -binary three-0.187.0.tgz | openssl base64 -A)" = "$expected"
  tar -xf three-0.187.0.tgz
  ln -s ../package node_modules/three
  node_modules/.bin/esbuild tools/three-entry.mjs --bundle --format=esm --target=es2022 --supported:template-literal=false --minify --outfile=extra-three.js
  cmp extra-three.js "$root/ui/extra-three.js"
)
```
