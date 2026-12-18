import { conditions, weatherFor } from './extra-conditions.js'

export function environmentPanel(panel,change) {
  const button = document.createElement('button')
  button.textContent = 'Environment'
  button.hidden = true
  button.setAttribute('aria-controls','extra-environment')
  button.setAttribute('aria-expanded','false')
  panel.querySelector('[data-save]').before(button)
  const pane = document.createElement('section')
  pane.id = 'extra-environment'
  pane.hidden = true
  pane.setAttribute('aria-label','Environment settings')
  pane.innerHTML = `
    <header><h3>Environment</h3><button data-back aria-label="Back to themes">×</button></header>
    <label>Camera <select name="camera">
      <option value="fixed">Fixed</option><option value="drift">Gentle drift</option>
      <option value="orbit">Slow orbit</option><option value="push">Slow push</option>
      <option value="pointer">Mouse parallax</option>
    </select></label>
    <label>Travel <input type="range" name="amount" min="0" max="100"><output></output></label>
    <label>Lighting <select name="light">
      <option value="original">Scene default</option>
      <option value="dawn">Dawn</option><option value="day">Day</option>
      <option value="dusk">Dusk</option><option value="night">Night</option>
      <option value="local">Local clock</option><option value="schedule">My schedule</option>
    </select></label>
    <label>Sunrise <input type="time" name="sunrise" required></label>
    <label>Sunset <input type="time" name="sunset" required></label>
    <label>Weather <select name="weather">
      <option value="original">Scene default</option><option value="clear">Clear</option>
      <option value="mist">Mist</option><option value="rain">Rain</option>
      <option value="snow">Snow</option><option value="heavy">Heavy snow</option>
      <option value="storm">Storm</option>
    </select></label>
    <label>Tint with accent colour <input type="checkbox" name="tint"></label>
    <p data-clock></p>
    <p data-help></p>
    <button data-original>Restore this environment</button>`
  panel.querySelector('.extra-library').prepend(pane)
  const field = name => pane.querySelector('[name='+name+']')
  const amount = field('amount')
  const label = name => field(name).parentElement
  let id, settings, still
  function options(){
    for (const key of Object.keys(settings)){
      const input = field(key)
      if(key==='tint') input.checked=settings.tint
      else if(input.value!==String(settings[key])) input.value=settings[key]
    }
    label('amount').hidden = settings.camera==='fixed'
    amount.nextElementSibling.value = settings.amount+'%'
    const local = settings.light==='local'
    const schedule = settings.light==='schedule'
    label('sunrise').hidden = label('sunset').hidden = !schedule
    const clock=pane.querySelector('[data-clock]')
    clock.hidden=!schedule && !local
    clock.textContent = local ? 'Follows the local clock with sunrise at 06:00 and sunset at 18:00.' :
      settings.sunrise===settings.sunset ? 'Choose different times for sunrise and sunset. Using the original lighting for now.' :
      'These times follow your local clock. Light changes gradually over 90 minutes.'
    const available = weatherFor(id)
    label('weather').hidden = available.length===1
    for(const option of field('weather').options) option.hidden = !available.includes(option.value)
    pane.querySelector('[data-help]').textContent = still
      ? 'These settings apply to live 3D. Choose Quality and Automatic to see them.'
      : 'These settings apply to this scene. Extra simulates weather without using your location.'
  }
  function open(enabled) {
    pane.hidden = !enabled
    button.setAttribute('aria-expanded',String(enabled))
    button.textContent = enabled ? 'Show themes' : 'Environment'
    if (enabled) {
      options()
      field('camera').focus({preventScroll:true})
      pane.scrollIntoView({block:'nearest'})
    }
  }
  button.onclick = () => open(pane.hidden)
  pane.querySelector('[data-back]').onclick = () => { open(false); button.focus() }
  pane.querySelector('[data-original]').onclick = () => change(id,conditions(id))
  pane.oninput = event => {
    const input=event.target
    if(!Object.hasOwn(settings,input.name) || !input.validity.valid) return
    const value=input.type==='checkbox' ? input.checked : input.type==='range' ? input.valueAsNumber : input.value
    change(id,conditions(id,{...settings,[input.name]:value}))
  }
  return {
    close:()=>open(false),
    update(scene,value,staticMode,diagnostics){
      id=scene
      settings=value
      still=staticMode
      button.hidden = !id || diagnostics
      if(button.hidden) open(false)
      if(!pane.hidden) options()
    }
  }
}
