// Exercise the picker extension without loading a user profile or contacting a provider.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const source = readFileSync(require.resolve('./ui/models.js'), 'utf8')

function picker() {
  const data = new Map()
  const localStorage = { getItem: id => data.get(id), setItem: (id, value) => data.set(id, value) }
  const useExtras = runInNewContext(source + '\nuseDesktopExtras', { localStorage })
  const options = [{ id: 'model-1' }, { id: 'model-2', disabled: true }]
  const sections = [{ options: [{ id: 'other/model-1' }] }]
  let state = []
  let index
  const react = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    cloneElement: (node, props) => ({ ...node, props: { ...node.props, ...props } }),
    useState(initial) {
      const i = index++
      state[i] ??= typeof initial === 'function' ? initial() : initial
      return [state[i], value => { state[i] = value }]
    },
    useEffect: effect => effect()
  }
  return {
    options,
    render(reload = false) {
      if (reload) state = []
      index = 0
      return useExtras(react, { options, sections }, true)
    }
  }
}

test('search ignores punctuation and filters provider sections without changing native options', () => {
  const { render, options } = picker()
  const [search, provider] = render().controls.children
  search.props.onChange({ target: { value: 'MODEL 1' } })
  assert.equal(render().list.options.length, 1)
  assert.equal(render().list.options[0], options[0])
  assert.equal(render().list.sections.length, 1)
  provider.props.onChange({ target: { value: 'Native' } })
  assert.equal(render().list.sections.length, 0)
  provider.props.onChange({ target: { value: 'other' } })
  assert.equal(render().list.options.length, 0)
  assert.equal(render().list.sections[0].options[0].id, 'other/model-1')
  assert.equal(options.length, 2)
})

test('saving a row preserves its handler, disabled state and order in the source', () => {
  const { render, options } = picker()
  const native = { props: { onSelect: assert.fail, disabled: true } }
  const [item, star] = render().row(options[1], native).children
  assert.equal(item, native)
  star.props.onClick({ stopPropagation() {} })
  assert.equal(render(true).list.options[0], options[1])
  render().controls.children[1].props.onChange({ target: { value: '★' } })
  assert.equal(render().list.options.length, 1)
  assert.equal(render().list.options[0].disabled, true)
  assert.equal(render().list.sections.length, 0)
  assert.equal(options[0].id, 'model-1')
})
