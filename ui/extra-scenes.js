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
Object.assign(themes, library)

export function animated(id) {
  const theme = themes[id]
  return id !== 'off' && (theme.category === 'original' || theme.category === 'gaming' || !!theme.darkArt)
}

export async function svgFor(id, mode) {
  const key = themes[id][mode + 'Art']
  if (key) return (await import('./extra-art-' + key + '.js')).default
}
