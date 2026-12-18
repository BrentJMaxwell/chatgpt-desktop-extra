// Inspect source files as data. Never execute a package recipe or a UI module.
const {execFileSync} = require('node:child_process')
const {readFileSync, lstatSync} = require('node:fs')
const {dirname, join} = require('node:path').posix
const {parse} = require('acorn')

const generated = new Set(['ui/extra-library.js', 'ui/extra-three.js'])
const plans = ['Proposed', 'In progress', 'Done', 'Dropped']

function checkVersion(files, errors) {
  const version = files.PKGBUILD?.match(/^pkgver=(\d+\.\d+\.\d+)$/m)?.[1]
  const launcher = files['extra.py']?.match(/^VERSION = "([^"]+)"$/m)?.[1]
  if (!version || version !== launcher) errors.push('Match the version in PKGBUILD and extra.py.')
  const latest = files['CHANGELOG.md']?.split(/^## /m)[1]
  if (!version || latest?.split(/\s/)[0] !== version || !/^- \S/m.test(latest)) {
    errors.push('Start CHANGELOG.md with the current version and a list of changes.')
  }
}

function checkDocument(files, name, text, errors) {
  const prose = text.replace(/^```[^]*?^```/gm, '').replace(/`[^`\n]+`/g, '')
  if (/\{\{[A-Z_]+\}\}/.test(prose)) errors.push(name + ': unresolved placeholder')
  for (const [,link,html] of prose.matchAll(/\]\(([^)\s]+)\)|(?:src|href)="([^"]+)"/g)) {
    const url = link ?? html
    if (!url || /^(?:[a-z]+:|#)/i.test(url)) continue
    const path = join(dirname(name), decodeURIComponent(url.split(/[?#]/)[0]))
    if (!Object.hasOwn(files,path)) errors.push(name + ': missing ' + path)
  }
  if (!name.startsWith('plans/') || name==='plans/README.md' || name==='plans/PLAN_RULES.md') return
  const status = text.match(/^Status: (.+)$/m)?.[1]
  if (!plans.includes(status)) errors.push(name + ': invalid or missing Status')
  const entry = '](' + name.slice('plans/'.length) + ') | ' + status + ' |'
  if (!files['plans/README.md']?.includes(entry)) errors.push(name + ': update the plan index')
}

function imports(node, deps) {
  if (!node?.type) return
  if (node.type==='ImportExpression' || node.type==='ImportDeclaration' || node.type.startsWith('Export')) {
    // Computed artwork imports are generated in tools/assets.mjs and exercised by test_themes.cjs.
    if (node.source?.type==='Literal') deps.add(node.source.value)
  }
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach(child => imports(child,deps))
    else if (value?.type) imports(value,deps)
  }
}

function checkModules(files, errors) {
  const active = new Set()
  const visited = new Set()
  function visit(name) {
    if (active.has(name)) errors.push('UI import cycle: ' + [...active,name].join(' -> '))
    if (visited.has(name) || generated.has(name)) return
    visited.add(name)
    active.add(name)
    const deps = new Set()
    imports(parse(files[name], {ecmaVersion:'latest',sourceType:'module'}),deps)
    for (const specifier of deps) {
      const target = join(dirname(name),specifier)
      if (!specifier.startsWith('.') || !target.startsWith('ui/') ||
          !target.endsWith('.js') || !Object.hasOwn(files,target)) {
        errors.push(name + ': expected local UI module, got ' + specifier)
      } else visit(target)
    }
    active.delete(name)
  }
  for (const name of Object.keys(files)) if (/^ui\/.*\.js$/.test(name)) visit(name)
}

function check(files) {
  const errors = []
  checkVersion(files,errors)
  if (!files['AGENTS.md']?.trim() || files['CLAUDE.md']?.trim() !== '@AGENTS.md') {
    errors.push('Keep instructions in AGENTS.md and point CLAUDE.md to it.')
  }
  for (const [name,text] of Object.entries(files)) {
    if (!text || generated.has(name)) continue
    const markdown = name.endsWith('.md')
    if (markdown) checkDocument(files,name,text,errors)
    if (!markdown && !/\.(?:[cm]?js|py|css)$/.test(name)) continue
    const lines = text.replace(/\n$/, '').split('\n').length
    // The existing gallery is being split. Remove this ceiling with the extraction.
    const limit = name==='ui/desktop-extra.js' ? 406 : name==='AGENTS.md' ? 40 : markdown ? 200 : 400
    if (lines > limit) errors.push(name + ': limit ' + limit + ' lines, found ' + lines)
  }
  checkModules(files,errors)
  return errors
}

module.exports = check
if (require.main===module) {
  const names = execFileSync('git',['ls-files','-co','--exclude-standard','-z'],{encoding:'utf8'})
  const files = Object.create(null)
  for (const name of names.split('\0').filter(Boolean)) {
    if (!lstatSync(name).isFile()) throw Error('Expected a regular file: ' + name)
    files[name] = !generated.has(name) && (name==='PKGBUILD' || /\.(?:[cm]?js|md|py|css)$/.test(name))
      ? readFileSync(name,'utf8') : ''
  }
  const errors = check(files)
  for (const error of errors) console.error(error)
  if (errors.length) process.exitCode = 1
  else console.log('Repository checks passed')
}
