const { test } = require('node:test')
const assert = require('node:assert/strict')
const { runInNewContext } = require('node:vm')
const { readFileSync } = require('node:fs')
const { adapt } = require('./picker.cjs')

// Two compiler layouts. Extra must preserve native selection even when there is
// preparation before the row's return and several declarators share a statement.
const fixture = `function Menu(view, models, search, query) {
  let active = "advanced" === view, state = React.useState("")
  let flag = true, list = search?.filter(models, query) ?? models, hasItems = list.options.length
  function row(item) {
    const label = item.label + " badge"
    return jsx(Item, {role: "menuitemradio", "aria-checked": item.selected,
      disabled: item.disabled, onSelect: item.onSelect, children: label}, item.id)
  }
  return {"data-model-picker-list": true, children: [list.beforeModels, list.options.map(row)]}
}`

test('renamed symbols, badges, native filters and disabled rows survive adaptation', () => {
  const extension = readFileSync('./ui/models.js', 'utf8')
  // The desktop emits return(0,l.jsx)(...) without a space after return.
  const minified = fixture.replace('return jsx(', 'return(0,jsx)(')
  for (const src of [fixture, minified, fixture.replaceAll('React', 'r9').replaceAll('list', 'xY')
    .replace('data-model-picker-xY', 'data-model-picker-list').replaceAll('row', 'f$')
    .replace('flag = true, ', '')]) {
    const react = {
      useState: value => [typeof value === 'function' ? value() : value, assert.fail],
      useEffect: fn => fn(),
      createElement: (type, props, ...children) => ({ type, props, children })
    }
    const menu = runInNewContext(adapt(src, extension) + '\nMenu',
      { React: react, r9: react, jsx: react.createElement, Item: 'button' })
    const item = { id: 'a', label: 'Alpha', onSelect: assert.fail, disabled: true }
    const result = menu('advanced', { options: [] }, { filter: () => ({ options: [item] }) }, '')
    const [controls, , [row]] = result.children
    assert.equal(controls.props.className, 'extra-filters')
    assert.equal(row.children[0].props.onSelect, item.onSelect)
    assert.equal(row.children[0].props.disabled, true)
    assert.equal(row.children[0].props.children, 'Alpha badge')
    assert.equal(row.children[1].props['aria-label'], 'Save a')
  }
})

test('ambiguous menus, changed contracts and duplicate patches never get guessed', () => {
  assert.throws(() => adapt(fixture + fixture.replace('Menu', 'Other'), ''), /menu/)
  assert.throws(() => adapt(fixture.replace('onSelect:', 'onChoose:'), ''), /row/)
  assert.throws(() => adapt(fixture.replace('advanced', 'custom'), ''), /view/)
  assert.throws(() => adapt(adapt(fixture, ''), ''))
})
