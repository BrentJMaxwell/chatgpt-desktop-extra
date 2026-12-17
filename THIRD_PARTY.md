# Theme credits

The colour data and the Scenes and Linux backdrops are adapted from [Claude Desktop Extra v19.9903.1-5](https://github.com/patrickjaja/claude-desktop-extra/tree/8dad373dd8830f3405fa670427f0c667e7e29616) by Patrick Jaja. See [the MIT licence](licenses/Claude-Desktop-Extra.txt). Community colours originate from [Noctalia community palettes](https://github.com/noctalia-dev/community-palettes).

The first 20 Scenes use Anthropic's theme-examples artwork under [Apache 2.0](licenses/Apache-2.0.txt). This port exports SVGs, isolates styles and controls playback in the Extra picker. Colour values are mapped to ChatGPT's interface. Gaming themes use new motion artwork. No bundled game art, spinners or Ark Hangar character images are included.

To refresh the data, review the upstream checkout and run `node tools/import-themes.cjs /path/to/reviewed/checkout`. This command runs the upstream scene generator locally. Inspect changes to the generated data before packaging.
