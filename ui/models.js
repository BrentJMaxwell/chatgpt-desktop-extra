// Runs inside the desktop's advanced picker. Each item retains its original onSelect.
function useDesktopExtras(React, original, active) {
  const key = 'desktop-extra.favourites.v1'
  const [query, search] = React.useState('')
  const [provider, filter] = React.useState('')
  const [stars, setStars] = React.useState(() => {
    try {
      const ids = JSON.parse(localStorage.getItem(key))
      if (Array.isArray(ids)) return new Set(ids.filter(id => typeof id === 'string'))
    } catch { /* Storage may be unavailable. */ }
    return new Set()
  })
  React.useEffect(() => {
    if (!active) {
      search('')
      filter('')
    }
  }, [active])

  const h = React.createElement
  const source = id => id.includes('/') ? id.split('/')[0] : 'Native'
  const unchanged = { list: original, controls: null, row: (_, native) => native }
  const sections = original?.sections ?? []
  if (!Array.isArray(original?.options) || !Array.isArray(sections) ||
      sections.some(group => !Array.isArray(group?.options))) return unchanged
  const entries = [...original.options, ...sections.flatMap(group => group.options)]
  if (!entries.length || entries.some(item => typeof item?.id !== 'string')) return unchanged
  const providers = [...new Set(entries.map(item => source(item.id)))].sort()
  const needle = query.toLowerCase().replace(/[^a-z0-9]/g, '')
  const select = options => options.filter(({ id }) => {
    if (provider === '★' && !stars.has(id)) return false
    if (provider && provider !== '★' && source(id) !== provider) return false
    return id.toLowerCase().replace(/[^a-z0-9]/g, '').includes(needle)
  }).sort((a, b) => Number(stars.has(b.id)) - Number(stars.has(a.id)))

  const list = { ...original, options: select(original.options) }
  if (needle || provider) {
    list.defaultOption = null
    list.featuredModelRow = null
    list.showHeading = false
  }
  if (original.sections) {
    list.sections = original.sections.map(group => ({ ...group, options: select(group.options) }))
      .filter(group => group.options.length)
  }
  function toggle(id) {
    const next = new Set(stars)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setStars(next)
    try { localStorage.setItem(key, JSON.stringify([...next])) } catch { /* Session only. */ }
  }
  const stop = event => event.stopPropagation()
  const interactions = {
    onPointerDown: stop, onPointerUp: stop, onClick: stop,
    onKeyDown: event => {
      if (!['Tab', 'Escape', 'ArrowDown', 'ArrowUp'].includes(event.key)) stop(event)
    }
  }
  const controls = h('div', { className: 'extra-filters', ...interactions },
    h('input', {
      type: 'search', placeholder: 'Find model', 'aria-label': 'Filter model IDs',
      value: query, onChange: event => search(event.target.value)
    }),
    h('select', {
      value: provider, 'aria-label': 'Model provider or favourites',
      onKeyDown: stop, onChange: event => filter(event.target.value)
    }, h('option', { value: '' }, 'All'), h('option', { value: '★' }, '★  Saved'),
    providers.map(name => h('option', { key: name, value: name }, name))),
    !list.options.length && !list.sections?.length && h('small', { role: 'status' }, 'No matching models')
  )
  function row({ id }, native) {
    const saved = stars.has(id)
    // A routed display name can be truncated before its provider suffix.
    const item = id.includes('/') && !native.props.SubText
      ? React.cloneElement(native, { SubText: h('span', { className: 'extra-route' }, id) })
      : native
    return h('div', { key: id, className: 'extra-row', title: id },
      item,
      h('button', {
        ...interactions, type: 'button', 'aria-pressed': saved,
        'aria-label': (saved ? 'Unsave ' : 'Save ') + id,
        onClick(event) { stop(event); toggle(id) }
      }, saved ? '★' : '☆')
    )
  }
  return { list, controls, row }
}
