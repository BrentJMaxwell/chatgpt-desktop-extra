# Theme credits

The colour data and the Scenes and Linux backdrops are adapted from [Claude Desktop Extra v19.9903.1-5](https://github.com/patrickjaja/claude-desktop-extra/tree/8dad373dd8830f3405fa670427f0c667e7e29616) by Patrick Jaja. See [the MIT licence](licenses/Claude-Desktop-Extra.txt). Community colours originate from [Noctalia community palettes](https://github.com/noctalia-dev/community-palettes).

The first 20 Scenes use Anthropic's theme-examples artwork under [Apache 2.0](licenses/Apache-2.0.txt). This port exports SVGs, isolates styles and controls playback in the Extra picker. Colour values are mapped to ChatGPT's interface. Gaming themes use new motion artwork. No bundled game art, spinners or Ark Hangar character images are included.

To refresh the data, review the upstream checkout and run `node tools/import-themes.cjs /path/to/reviewed/checkout`. This command runs the upstream scene generator locally. Inspect changes to the generated data before packaging.

## 3D rendering

The 3D scenes use an offline subset of [Three.js r187](https://github.com/mrdoob/three.js/tree/r187), released under the [MIT licence](licenses/three.txt). The scene geometry, shader code, procedural textures and stills are original to Extra. No models or textures are downloaded at runtime.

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
