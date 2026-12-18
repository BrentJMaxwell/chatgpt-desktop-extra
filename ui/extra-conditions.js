const defaults = {
  camera:'fixed', amount:40, light:'original', weather:'original',
  sunrise:'06:00', sunset:'18:00', tint:false
}
const choices = {
  camera:['fixed','drift','orbit','push','pointer'],
  light:['original','dawn','day','dusk','night','local','schedule'],
  weather:['original','clear','mist','rain','snow','heavy','storm']
}
const outdoors = new Set(['northern-lights-3d','snow-pines-3d','rainy-city','ocean-dusk'])
export function weatherFor(id) {
  if (outdoors.has(id)) return choices.weather
  if (id === 'cosy-study') return ['original','clear','rain','snow','storm']
  return ['original']
}

export function conditions(id,value) {
  const result = { ...defaults }
  if (!value || typeof value !== 'object') return result
  for (const key of ['camera','light','weather']) {
    const allowed = key === 'weather' ? weatherFor(id) : choices[key]
    if (allowed.includes(value[key])) result[key] = value[key]
  }
  for (const key of ['sunrise','sunset']) {
    if (typeof value[key] === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value[key])) result[key] = value[key]
  }
  if (Number.isInteger(value.amount)) result.amount = Math.min(100,Math.max(0,value.amount))
  result.tint = value.tint === true
  return result
}

// Only the local civil clock is used. No position or external weather data.
const minutes = time => Number(time.slice(0,2))*60 + Number(time.slice(3))
export function sunlight(options,date) {
  if(options.light==='original') return null
  if(options.light==='day') return {light:1,east:.5}
  if(options.light==='night') return {light:0,east:.35}
  if(options.light==='dawn') return {light:.5,east:1}
  if(options.light==='dusk') return {light:.5,east:0}
  const custom = options.light === 'schedule'
  const sunrise = custom ? minutes(options.sunrise) : 360
  const sunset = custom ? minutes(options.sunset) : 1080
  const span = (sunset-sunrise+1440)%1440
  if (!span) return null
  const now = date.getHours()*60+date.getMinutes()+date.getSeconds()/60
  const since = (now-sunrise+1440)%1440
  const distance = since<=span ? Math.min(since,span-since) : -Math.min(since-span,1440-since)
  const phase = since<=span ? since/span : 1+(since-span)/(1440-span)
  return {light:Math.min(1,Math.max(0,.5+distance/90)),east:.5+.5*Math.cos(Math.PI*phase)}
}
