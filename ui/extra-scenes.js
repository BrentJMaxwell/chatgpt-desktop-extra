import { library } from './extra-library.js'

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
export const worlds = {
  'northern-lights-3d': ['Northern Lights 3D','#58ebc5','#0a1b32','#127662'],
  'snow-pines-3d': ['Snow Pines 3D','#adc9ff','#151b35','#395c97'],
  'orbital-sunrise': ['Orbital Sunrise','#ffac72','#0c1430','#a74913'],
  'ocean-dusk': ['Ocean at Dusk','#ffb381','#271933','#9e4434'],
  'rainy-city': ['Rainy Cyberpunk City','#68ddff','#111332','#136199'],
  'tropical-lagoon': ['Tropical Lagoon','#4de2da','#042836','#037576'],
  'cosy-study': ['Cosy Study','#f7be74','#261817','#884516'],
  'black-hole': ['Black Hole','#ff9472','#100e25','#a53d28'],
  'molt-run': ['Trade Run','#65fbe8','#0b1428','#046b77']
}
for (const [id, [name,accent,base,day]] of Object.entries(worlds)) {
  themes[id] = { name, category:'world', dark:[accent,base,'#eef4ff','#b5c2d7'],
    light:[day,'#f3f6fb','#142036','#445268'] }
}
themes['hex-bloom'] = {
  name: 'Hex Bloom', category: 'scene', hex: true,
  dark: ['#ffed76', '#000000', '#f7f5ed', '#c4c1b8'],
  light: ['#805900', '#faf9f5', '#211f1a', '#59564d']
}
themes['hex-pulse'] = { ...themes['hex-bloom'], name: 'Hex Pulse' }
Object.assign(themes, library)

export function animated(id) {
  const theme = themes[id]
  return id !== 'off' && (theme.hex || ['original','world','gaming'].includes(theme.category) || !!theme.darkArt)
}

export async function svgFor(id, mode) {
  const key = themes[id][mode + 'Art']
  if (key) return (await import('./extra-art-' + key + '.js')).default
}
