import { library, artwork } from './extra-library.js'

const originals = {
  aurora: ['Northern lights', '#5ff1c5', '#091b38', '#965eff'],
  winter: ['First snow', '#c6efff', '#162642', '#559ad6'],
  sunset: ['Afterglow', '#ffac72', '#271243', '#ea4684'],
  orbit: ['Deep orbit', '#beb4ff', '#0c1034', '#5766ed'],
  off: ['System', '#a1a1aa', '#151619', '#383a40']
}
export const themes = {}
for (const [id, [name, ...palette]] of Object.entries(originals)) {
  themes[id] = { name, category: 'original', dark: palette, light: palette }
}
Object.assign(themes, library)

export function animated(id) {
  const theme = themes[id]
  return id !== 'off' && (theme.category === 'original' || theme.category === 'gaming' || !!theme.darkArt)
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
      scene += '<g fill="' + base + '" opacity="' + (0.42 + layer * 0.28) + '">' +
        repeat(40, i => {
          const h = 120 + (i * 199 + index * 77 + layer * 51) % 333 + 100 * (2 - layer)
          return '<rect x="' + i * width + '" y="' + (1000 - h) + '" width="' + (width - 2) + '" height="' + h + '"/>' +
            repeat(6, j => '<rect class="pulse" style="animation-delay:-' + ((i+j)%7) +
              's" fill="' + detail + '" x="' + (i*width + 6) + '" y="' + (1020 - h + 15*j) + '" width="12" height="5"/>')
        }) + '</g>'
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

export function svgFor(id, mode) {
  const theme = themes[id]
  if (theme.category === 'gaming') return arcade(id, theme[mode])
  return artwork[theme[mode + 'Art']]
}

// Isolate SVG IDs, style selectors and animation names from the desktop and each other.
export function surface(host) {
  const shadow = host.attachShadow({ mode: 'closed' })
  let last, canvas, animations
  return (id, mode, playing, speed) => {
    const key = id + mode
    if (key !== last) {
      last = key
      canvas = null
      shadow.replaceChildren()
      const svg = svgFor(id, mode)
      if (svg) {
        shadow.innerHTML = svg
      } else if (animated(id)) {
        canvas = document.createElement('canvas')
        canvas.style.cssText = 'width:100%;height:100%;display:block'
        shadow.append(canvas)
      }
      animations = shadow.getAnimations()
    }
    for (const animation of animations) {
      animation.playbackRate = speed
      if (playing) animation.play()
      else animation.pause()
    }
    return canvas
  }
}
