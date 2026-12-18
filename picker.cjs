// Adapt the native menu without relying on chunk names or minified identifiers.
const { parse } = require('acorn')
const fs = require('node:fs')
const path = require('node:path')

function one(items, label) {
  if (items.length !== 1) throw new Error(label)
  return items[0]
}

function* nodes(root, descend = true) {
  if (!root?.type) return
  yield root
  if (!descend && /Function/.test(root.type)) return
  for (const value of Object.values(root)) {
    if (Array.isArray(value)) {
      for (const child of value) yield* nodes(child, descend)
    } else if (value?.type) yield* nodes(value, descend)
  }
}

function prop(obj, key) {
  return obj?.properties?.find(p => !p.computed && (p.key?.name ?? p.key?.value) === key)?.value
}

const member = (node, name) => node?.type === 'MemberExpression' && !node.computed &&
  node.property.name === name
const parseModule = source => parse(source, { ecmaVersion: 'latest', sourceType: 'module' })

function adapt(source, extension) {
  const tree = [...nodes(parseModule(source))]
  const menu = one(tree.filter(n => prop(n, 'data-model-picker-list')), 'menu')
  const children = prop(menu, 'children')
  const list = one(children.elements.filter(n => member(n, 'beforeModels')), 'list').object.name
  const body = one(tree.filter(n => n.body?.type === 'BlockStatement' &&
    n.start < menu.start && n.end > menu.end && [...nodes(n.body, false)].includes(menu)), 'scope').body
  const local = [...nodes(body, false)]
  const vars = body.body.flatMap(n => n.declarations ?? [])
  const model = one(vars.filter(n => n.id.name === list && n.init?.type === 'LogicalExpression' &&
    n.init.operator === '??' && member(n.init.left.expression?.callee, 'filter') &&
    n.init.right.name && n.init.left.expression.arguments[0]?.name === n.init.right.name), 'filter')
  const active = one(vars.filter(n => n.start < model.start && n.id.name &&
    n.init?.operator === '===' && [n.init.left, n.init.right].some(v => v.value === 'advanced')), 'view')
  const react = one([...new Set(local.filter(n => member(n, 'useState') && n.object.name &&
    n.start < model.start).map(n => n.object.name))], 'react')

  // Preserve the entire native element, including badges, access checks and selection.
  const rows = []
  for (const fn of body.body.filter(n => n.type === 'FunctionDeclaration')) {
    const arg = fn.params[0]?.name
    if (!arg || fn.params.length !== 1) continue
    const returns = [...nodes(fn.body, false)].filter(n => n.type === 'ReturnStatement')
    if (returns.length !== 1) continue
    const element = returns[0].argument
    const [, props, key] = element?.arguments ?? []
    const checked = prop(props, 'aria-checked')
    if (prop(props, 'role')?.value === 'menuitemradio' && prop(props, 'onSelect') &&
        member(checked, 'selected') && checked.object.name === arg &&
        member(key, 'id') && key.object.name === arg &&
        [...nodes(children)].some(n => member(n.callee, 'map') && n.arguments[0]?.name === fn.id.name)) {
      rows.push({ arg, element })
    }
  }
  const { arg, element } = one(rows, 'row')
  if (source.includes('desktopPickerExtras') || source.includes('useDesktopExtras')) throw new Error('collision')
  const read = n => source.slice(n.start, n.end)
  const edits = [
    [model.start, model.end, `desktopPickerExtras=useDesktopExtras(${react},${read(model.init)},${active.id.name}),${list}=desktopPickerExtras.list`],
    [children.start + 1, children.start + 1, 'desktopPickerExtras.controls,'],
    // The original '(' may be the only delimiter after a minified return.
    [element.start, element.end, `(desktopPickerExtras.row(${arg},${read(element)}))`]
  ]
  for (const [start, end, text] of edits.sort((a, b) => b[0] - a[0])) {
    source = source.slice(0, start) + text + source.slice(end)
  }
  source += '\n' + extension
  // A merged keyword and identifier can still parse as valid JavaScript.
  const result = [...nodes(parseModule(source))]
  one(result.filter(n => n.type === 'ReturnStatement' && member(n.argument?.callee, 'row') &&
    n.argument.callee.object.name === 'desktopPickerExtras'), 'missing row return')
  return source
}

if (require.main === module) {
  const file = process.argv[2]
  const source = fs.readFileSync(file, 'utf8')
  const extension = fs.readFileSync(path.join(__dirname, 'ui/models.js'), 'utf8')
  let result
  try { result = adapt(source, extension) } catch { process.exit(2) }
  fs.writeFileSync(file, result)
}
module.exports = { adapt }
