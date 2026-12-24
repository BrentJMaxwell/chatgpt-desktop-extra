// Package the catalogue separately. Precompute each still once, outside the webview.
import { mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { library, artwork } from '../ui/extra-library.js'
import { worlds } from '../ui/extra-scenes.js'
const dest = process.argv[2]
mkdirSync(dest, { recursive: true })
for (const file of ['desktop-extra.js','desktop-extra.css','models.js',
    ...['scenes','motion','aurora','gpu','metrics','draw','hex','hex-gpu','player','world','three','field',
      'space','pines','horizon','orbital','singularity','winter','ocean','lagoon','city','study',
      'molt','traffic','cargo','hull','fittings','instruments','bridge','brood','mantle','crew','navigator','portrait','flight',
      'environment','weather','conditions','controls','camera','binary','mesh','pack','store','object','collection','local','panel']
      .map(name=>'extra-'+name+'.js')]) {
  copyFileSync(new URL('../ui/' + file, import.meta.url), join(dest, file))
}
for (const id of Object.keys(worlds)) for (const kind of ['still','thumb']) {
  const file = 'extra-' + kind + '-' + id + '.webp'
  copyFileSync(new URL('../ui/posters/' + file, import.meta.url), join(dest, file))
}
for (const [id, theme] of Object.entries(library)) {
  if (theme.category !== 'gaming') continue
  for (const mode of ['dark','light']) {
    const key = id + '-' + mode
    theme[mode + 'Art'] = key
    artwork[key] = arcade(id, theme[mode])
  }
}
writeFileSync(join(dest, 'extra-library.js'), 'export const library = ' + JSON.stringify(library))
for (const [key, svg] of Object.entries(artwork)) {
  if (!/^[a-z0-9-]+$/.test(key)) throw Error(key)
  // Keep every snow glyph and delay. Opacity can be composited independently
  // of the forest paths, unlike inherited fill-opacity on the whole subtree.
  // Move each falling layer as a group so the compositor can reuse the snow glyphs.
  const full = key === 'snow-pines' ? svg.replace(/<style>[\s\S]*?<\/style>/, css =>
    css.replaceAll('fill-opacity:', 'opacity:')
      .replace('.settle{animation:settle 160s linear infinite}', '.settle>*{animation:settle 160s linear infinite;animation-delay:inherit}')
  ).replace(/(<text class="[abc]"[^>]+) style="(animation:fall[abc] [^"]+)">(.*?<\/text>)/g,
    '<g style="$2">$1>$3</g>'
  ).replace(/<g class="settle"[^>]*>.*?<\/g>/g, splitSnow) : svg
  writeFileSync(join(dest, 'extra-art-' + key + '.js'), 'export default ' + JSON.stringify(full))
  const still = svg.replace('</svg>', '<style>*{animation-play-state:paused!important}</style></svg>')
  writeFileSync(join(dest, 'extra-still-' + key + '.svg'), still)
}

// A few marks at opposite edges otherwise allocate a screen-wide opacity
// layer. Keep the original overlap, timing and coordinates in smaller layers.
// This artwork uses a 1600-unit viewBox with some marks outside its edges.
function splitSnow(group) {
  const section = x => Math.floor(Math.max(0, Number(x)) / 800)
  return group.replace(/<path d="([^"]+)"([^>]+)\/>/g, (_, d, attrs) => {
    const cells = d.match(/M-?\d+ -?\d+h\d+v\d+h-\d+z/g)
    if (cells?.join('') !== d) throw Error('Unexpected Snow Pines path')
    const parts = Map.groupBy(cells, cell => section(cell.slice(1, cell.indexOf(' '))))
    return Array.from(parts.values(), part => '<path d="' + part.join('') + '"' + attrs + '/>').join('')
  }).replace(/<text x="([^"]+)" y="([^"]+)"([^>]*)>(.*?)<\/text>/g, (_, x, y, attrs, text) => {
    const xs = x.split(' '), ys = y.split(' ')
    if (xs.length !== text.length || ys.length !== text.length) throw Error('Unexpected Snow Pines glyphs')
    const parts = Map.groupBy([...xs.keys()], i => section(xs[i]))
    return Array.from(parts.values(), ids => '<text x="' + ids.map(i => xs[i]).join(' ') +
      '" y="' + ids.map(i => ys[i]).join(' ') + '"' + attrs + '>' +
      ids.map(i => text[i]).join('') + '</text>').join('')
  })
}

// Original arcade motion studies. Colours follow the corresponding palette.
function arcade(id, [accent, base, ink, detail]) {
  const shape = id.slice(4)
  const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
  const sky = '<defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="' + base +
    '"/><stop offset="1" stop-color="' + accent + '"/></linearGradient></defs>'
  let scene = ''
  if (shape.startsWith('gta-')) {
    const index = ['i','ii','iii','iv','v','vi'].indexOf(shape.slice(4))
    const x = 240 + index * 215
    scene = '<circle class="float" cx="' + x + '" cy="390" r="185" fill="' + ink + '" opacity=".72"/>'
    for (let layer = 0; layer < 3; layer++) {
      const width = 44 + 26 * layer
      const lights = Array(7).fill('')
      scene += '<g fill="' + base + '" opacity="' + (0.42 + layer * 0.28) + '">' +
        repeat(40, i => {
          const h = 120 + (i * 199 + index * 77 + layer * 51) % 333 + 100 * (2 - layer)
          for (let j = 0; j < 6; j++) {
            lights[(i+j)%7] += `M${i*width+6} ${1020-h+15*j}h12v5h-12z`
          }
          return `<rect x="${i*width}" y="${1000-h}" width="${width-2}" height="${h}"/>`
        }) + lights.map((d, i) =>
          `<path class="pulse" style="animation-delay:-${i}s" fill="${detail}" d="${d}"/>`
        ).join('') + '</g>'
    }
    scene += '<path class="drive" d="M-180 895h165m-92 17h120" stroke="' + ink + '" stroke-width="7"/>'
  } else {
    const motif = {
      mario: '<rect width="65" height="65" rx="12"/>',
      playstation: '<path d="M-120 0Q-60 -100 0 0T120 0" fill="none" stroke-width="12"/>',
      gameboy: '<path d="M0 0h24v24H0zM34 34h24v24H34zM0 34h24v24H0z"/>',
      'final-fantasy': '<path d="M0 -95L35 0 0 68 -35 0Z" fill-opacity=".4" stroke-width="4"/>',
      zelda: '<path d="M0 0Q-50 -70 44 -90Q80 -12 0 0"/>',
      warcraft: '<circle r="85" fill="none" stroke-dasharray="6 11" stroke-width="14"/>',
      dragonball: '<circle r="40" stroke-width="8" fill-opacity=".25"/>',
      'ark-hangar': '<path d="M0 0h66l-40 80h-66z" />'
    }[shape]
    scene = repeat(34, i => '<g transform="translate(' + (i*727%1600) + ' ' + (i*311%1150) +
      ') scale(' + (0.2 + i%8/9) + ')" opacity="' + (0.15 + i%6/12) +
      '"><g class="rise" style="animation-delay:-' + (i*7%29) + 's">' + motif + '</g></g>')
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">' +
    '<style>.rise{animation:rise 29s ease-in-out infinite alternate}.drive{animation:drive 7s linear infinite}' +
    '.float{animation:rise 36s ease-in-out infinite alternate}.pulse{animation:pulse 5s infinite alternate}' +
    '@keyframes pulse{to{opacity:.17}}@keyframes rise{to{transform:translateY(-155px) rotate(20deg)}}' +
    '@keyframes drive{to{transform:translateX(1800px)}}</style>' + sky +
    '<rect width="1600" height="1000" fill="url(#sky)"/><g stroke="' + ink + '" fill="' + ink + '">' + scene + '</g></svg>'
}

