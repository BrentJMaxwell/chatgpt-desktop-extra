const test = require('node:test')
const assert = require('node:assert/strict')
const check = require('./tools/check-repo.cjs')

const fixture = {
  'PKGBUILD': 'pkgver=1.2.3\n',
  'extra.py': 'VERSION = "1.2.3"\n',
  'CHANGELOG.md': '## 1.2.3 · 1 May 2026\n\n- Fixed resizing.\n',
  'AGENTS.md': '[Guide](docs/README.md)',
  'CLAUDE.md': '@AGENTS.md',
  'docs/README.md': '[Start](../AGENTS.md#start)\n`[Sample](not-a-file)`',
  'plans/README.md': '| [Launch](repository/app/001-launch.md) | In progress |',
  'plans/repository/app/001-launch.md': '# Launch\nStatus: In progress',
  'ui/gallery.js': "import {x} from './palette.js'",
  'ui/palette.js': 'export const x = 1'
}
const errors = edits => check({...fixture, ...edits}).join('\n')

test('release requires a consistent package, launcher and newest changelog section', () => {
  assert.equal(errors({}), '')
  assert.match(errors({'PKGBUILD':'pkgver=1.2.4'}), /version/)
  assert.match(errors({'extra.py':'VERSION = "1.2.2"'}), /version/)
  assert.match(errors({'CHANGELOG.md':'## 1.2.3\n\n## 1.2.2\n- Old change'}), /CHANGELOG/)
})

test('check links, limits and unfinished instructions', () => {
  assert.match(errors({'AGENTS.md':'[See](docs/missing.md)'}), /missing.md/)
  assert.match(errors({'docs/README.md':'![Image](gone.png)'}), /gone.png/)
  assert.match(errors({'README.md':'<img src="deleted.png">'}), /deleted.png/)
  assert.match(errors({'AGENTS.md':'Line\n'.repeat(41)}), /40 lines/)
  assert.match(errors({'docs/README.md':'Line\n'.repeat(201)}), /200 lines/)
  assert.match(errors({'README.md':'{{PROJECT_NAME}}'}), /placeholder/)
  assert.match(errors({'ui/a.js':'// note\n'.repeat(401)}), /400 lines/)
})

test('plans and their index must agree', () => {
  assert.match(errors({'plans/README.md':'# Empty'}), /001-launch/)
  assert.match(errors({'plans/repository/app/001-launch.md':'Status: Done'}), /001-launch/)
  assert.match(errors({'plans/repository/app/001-launch.md':'Status: Maybe'}), /Status/)
})

test('webview modules stay local, resolve and have no import cycles', () => {
  assert.match(errors({'ui/gallery.js':"import '../tools/x.js'"}), /tools/)
  assert.match(errors({'ui/gallery.js':"import('node:fs')"}), /node:fs/)
  assert.match(errors({'ui/gallery.js':"export * from './missing.js'"}), /missing.js/)
  assert.match(errors({'ui/palette.js':"import './gallery.js'"}), /cycle/)
})
