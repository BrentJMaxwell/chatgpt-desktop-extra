// All user/file strings are assigned with textContent or value.
export function localPanel(panel){
  const pane=document.createElement('section')
  pane.id='extra-local'
  pane.hidden=true
  pane.setAttribute('aria-label','Local scenes')
  pane.innerHTML=`
    <header><h3>Local scenes</h3><button data-exit aria-label="Back to themes">×</button></header>
    <div data-feedback role="status" hidden></div>
    <input type="file" accept=".json,.glb" hidden aria-label="Choose a scene or model">
    <div data-list>
      <div class="local-actions">
        <button data-import>Import file</button>
        <button data-copy>Save a copy</button>
        <button data-export>Export</button>
      </div>
      <p data-instructions></p>
      <details hidden>
        <summary>Model position and rotation</summary>
        <label>Side <select name="position">
          <option value="left">Left</option><option value="centre">Centre</option><option value="right">Right</option>
        </select></label>
        <label>Size <input type="range" name="size" min="25" max="140"><output></output></label>
        <label>Height <input type="range" name="height" min="-40" max="40"><output></output></label>
        <label>Angle <input type="range" name="yaw" min="-180" max="180"><output></output></label>
        <label>Spin <select name="spin">
          <option value="fixed">Off</option><option value="slow">Slow</option><option value="reverse">Reverse</option>
        </select></label>
        <p>Edits stay with the current selection. Save a copy to keep them when switching scenes.</p>
      </details>
      <div class="local-heading"><h4>Saved on this device</h4><button data-reload>Reload</button></div>
      <ul aria-label="Saved scenes"></ul>
      <p data-blank hidden>Import a file or save your first 3D scene here.</p>
    </div>
    <div data-edit hidden>
      <h4 data-title></h4>
      <p data-summary></p>
      <label>Scene name <input name="sceneTitle" type="text" maxlength="48" autocomplete="off"></label>
      <div class="local-actions"><button data-cancel>Cancel</button><button data-add>Save and use</button></div>
    </div>
    <div data-confirm hidden>
      <h4>Remove saved scene?</h4>
      <p data-warning></p>
      <div class="local-actions"><button data-keep>Keep</button><button data-remove>Remove</button></div>
    </div>`
  panel.querySelector('.extra-library').prepend(pane)
  return pane
}

export function row(record,base,active,choose,save,remove){
  const item=document.createElement('li')
  item.innerHTML=`<button data-use><b></b><span></span></button>
    <button data-download>Export</button><button data-delete aria-label="Remove">×</button>`
  const use=item.querySelector('[data-use]')
  use.setAttribute('aria-pressed',String(record.id===active?.id))
  use.querySelector('b').textContent=record.name
  use.querySelector('span').textContent=base+(record.kind==='model'?' · Model':' · Preset')
  use.onclick=choose
  const file=item.querySelector('[data-download]')
  file.setAttribute('aria-label','Export '+record.name)
  file.onclick=save
  const button=item.querySelector('[data-delete]')
  button.setAttribute('aria-label','Remove '+record.name)
  button.onclick=remove
  return item
}
