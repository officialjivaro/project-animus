const $ = selector => document.querySelector(selector)
const page = $('#page')
const menu = $('#menu')
const sidebar = $('#sidebar')
const modelPanel = $('#model-panel')
const comparison = $('#comparison')
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const navLinks = keys => keys.map(key=>`<a href="#${key}">${esc(labels[key]||areas.get(key))}</a>`).join('')
sidebar.innerHTML = `
  ${navLinks(['overview','inventory','backlog','roadmap','archive'])}
  <h2>Showcase</h2>${navLinks(['study','gallery','compare','latest-assets','gears'])}
  <h2>Explore</h2>${navLinks(['places','locations','resources'])}
  <details><summary>Jump to area</summary><div class="area-links">${navLinks([...areas.keys()])}</div></details>
  <h2>Systems</h2>${navLinks(['story','characters','combat','items','gear-equipment','character-equipment','enemies','ui','textures','rendering','unreal','player-features','audio','performance','engine'])}`

function setMenu(open){
  sidebar.classList.toggle('open',open)
  menu.setAttribute('aria-expanded',String(open))
}
menu.onclick=()=>setMenu(!sidebar.classList.contains('open'))
document.addEventListener('keydown',event=>{
  if(event.key==='Escape')setMenu(false)
})
$('#find').onsubmit=event=>{
  event.preventDefault()
  const query=new URLSearchParams({q:$('#global').value.trim()})
  location.hash='inventory?'+query
  $('#global').value=''
}

function heading(title,section='Project Animus'){
  return `<div class="heading"><div><small>${section}</small><h1>${title}</h1></div><a href="#overview">Overview ↗</a></div>`
}
function status(entry){
  return `<span class="state ${slug(progress(entry))}">${entry.state}</span>`
}
function record(entry){
  return `<a class="record" href="${linkTo(entry)}">
    ${entry.image?`<img class="thumb" alt="" loading="lazy" src="${mediaURL(entry.image)}">`:`<time>${esc(dateLabel(entry))}</time>`}
    <div><strong>${esc(entry.title)}</strong><small>${esc([buildName[entry.build||'Native'],entry.topic,entry.area==='Systems'?null:entry.area,entry.stats?.Task||entry.stats?.Enemy||entry.stats?.Pilot||entry.stats?.Character].filter(Boolean).join(' · '))}</small></div>
    ${status(entry)}<i>›</i></a>`
}
function overview(){
  const shortcuts=[
    ['study','3D models','Orbit six original studies'],
    ['places','Area progress','Browse '+summary.fields+' mapped fields'],
    ['compare','Texture slider','Compare the Dazil sand'],
    ['roadmap','Roadmap','Follow the next milestones']
  ]
  page.innerHTML=`<div class="hero"><a class="landmark" href="#tower" aria-label="Inspect the Dazil tower in 3D"><i class="spire"></i><span>Dazil tower &nbsp; ↗</span></a>
    <small>Xenogears &nbsp; / &nbsp; Fan enhancement project</small>
    <h1>Project<br><em>Animus</em></h1>
    <p>Explore the rebuilt environments, revised battles and expanded story of Xenogears.</p>
    <a class="primary" href="#inventory">Browse all ${pretty(total)} records <b>❯</b></a></div>
    <div class="shortcuts">${shortcuts.map(([key,title,body])=>`
      <a href="#${key}"><strong>${title}</strong><span>${body}</span><i>↗</i></a>`).join('')}</div>
    <div class="links overview-links"><a href="#backlog">${summary.tasks} open tasks</a><a href="#gear-equipment?kind=Starting+loadout">Gear loadouts</a><a href="#enemies?kind=Enemy">Enemy profiles</a><a href="#resources">${pretty(summary.census)} asset references</a></div>
    <div class="subhead"><h2>Materials</h2><a href="#gallery">All ${gallery.length} previews →</a></div>
    ${galleryStrip(['fieldstone','oak','clay','moss','shop-cloth-purple','iron'].map(key=>byId.get('material-'+key)))}
    <div class="subhead"><h2>Latest changes</h2><a href="#archive">Full journal →</a></div>
    ${[...entries,...summary.latest].sort(newest).slice(0,6).map(record).join('')}
    <div class="subhead"><h2>Explore by system</h2></div>
    <div class="links">${navLinks(Object.keys(topics).filter(k=>k!=='roadmap-notes'))}</div>`
}
function roadmap(){
  page.innerHTML=heading('Roadmap')+`<div class="tracks">${milestones.map(([name,ids])=>`
    <section><h2>${name}</h2>${ids.map(id=>{
      const e=byId.get(id)
      return `<a href="${linkTo(e)}" class="node ${slug(progress(e))}"><strong>${e.title}</strong>${status(e)}</a>`
    }).join('')}</section>`).join('')}</div>
    <div class="subhead"><h2>Story & world plans</h2></div>${entries.filter(e=>e.topic==='Story').map(record).join('')}`
}

function areaIndex(){
  page.innerHTML=heading('Areas')+`<div class="links"><a href="#locations?kind=Field">Browse ${summary.fields} fields →</a><a href="#roadmap">Opening route →</a></div>
    <div class="grid">${Array.from(areas,([key,name])=>{
      const work=catalog.filter(e=>e.area===name&&!e.key)
      const fields=work.filter(e=>e.kind==='Field').length
      const enemies=work.filter(e=>e.kind==='Enemy').length
      return `<a href="#${key}"><small>${fields} fields · ${enemies} enemy profiles</small><h2>${esc(name)}</h2>${esc(work.find(e=>e.date)?.title||'Explore records')} ↗</a>`
    }).join('')}</div>`
}
function properties(stats){
  if(!stats)return ''
  return `<dl class="stats">${Object.entries(stats).map(([key,value])=>
    `<div class="${String(value).length>65?'wide':''}"><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`
  ).join('')}</dl>`
}
function crossLinks(e){
  const linked=new Set((e.links||[]).map(id=>byId.get(id)).filter(Boolean))
  const terms=new Set([e.title,e.stats?.Gear,e.stats?.Enemy,e.stats?.Item,e.stats?.['Part 1'],e.stats?.['Part 2'],e.stats?.['Part 3']].filter(Boolean))
  if(/\bweltall\b/i.test(e.title))terms.add('Weltall')
  for(const row of catalog){
    if(row.key||row===e)continue
    if(terms.has(row.title)||terms.has(row.title.split(' (')[0])||row.stats?.Gear===e.title||row.stats?.Enemy===e.title)linked.add(row)
  }
  if(e.id==='gear-loadouts')for(const row of catalog)if(row.kind==='Starting loadout')linked.add(row)
  linked.delete(e)
  return [...linked]
}
function moveTable(rows){
  if(!rows?.length)return ''
  return `<h2>Moves</h2><div class="scroll"><table><thead><tr>${['Move','Hits','Power','Element','Status','Target','Frequency'].map(h=>`<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
function detail(e){
  const areaLink=e.area==='Systems'?'':`<a href="#area-${slug(e.area)}">${esc(e.area)} →</a>`
  const linked=crossLinks(e)
  const peers=linked.length?linked:catalog.filter(other=>other!==e&&other.topic===e.topic&&other.kind===e.kind).slice(0,6)
  const note=e.kind==='Backlog'?'This task remains on the project backlog. Its status describes the work still tracked.':
    e.key?'This entry documents the original asset. Scene numbers identify where it was recorded.':
    e.state==='Design'?'Project design. The values below describe a revision and may still change.':
    e.state==='Reference'?'Original game reference. Use related records to see changes to this entry.':
    e.state==='Reported'?'From the player-facing change log for this date.':''
  const matching=e.kind==='Field'?gallery.filter(m=>m.links.includes(e.id)):e.area!=='Systems'?gallery.filter(m=>m.area===e.area&&m!==e).slice(0,4):[]
  const loadout=e.id==='gear-loadouts'
  page.innerHTML=heading(esc(e.title),esc(e.topic)+' / '+esc(dateLabel(e)))+`
    <article>${status(e)} <small>${buildName[e.build]} · ${esc(e.area)}</small>
    ${e.image?`<img class="material" src="${mediaURL(e.image)}" alt="${esc(e.title)}">`:''}
    ${e.body?`<p>${esc(e.body)}</p>`:''}
    ${note?`<p class="guide">${note}</p>`:''}
    ${properties(e.key?{'Asset ID':e.key,...assetStats(e),'Scenes':e.scene.join(', ')||'No scene listed'}:e.stats)}
    ${moveTable(e.moves)}
    ${loadout?'<a class="primary" href="#gear-equipment?kind=Starting+loadout">Browse all starting loadouts →</a>':''}
    ${e.media?`<a class="primary" href="${studyLink(e)}">${e.media==='sand'?'Compare textures':'Open 3D study'} →</a>`:''}
    <div class="links"><a href="#${topicKey(e.topic)}">All ${esc(e.topic)} →</a>${areaLink}
    ${e.kind==='Field'?`<a href="#resources?field=${e.stats.Field}">Field assets →</a>`:''}
    ${e.image?'<a href="#gallery">Gallery →</a>':''}
    ${e.kind==='Backlog'?'<a href="#backlog">All open work →</a>':''}
    <a href="#inventory?q=${encodeURIComponent(e.title.split(' (')[0])}">Search this name →</a></div></article>
    ${peers.length?'<div class="subhead"><h2>Related records</h2></div>'+peers.map(record).join(''):''}
    ${matching.length?'<div class="subhead"><h2>Materials</h2><a href="#gallery">Full gallery →</a></div>'+galleryStrip(matching):''}`
}

function mediaPage(key){
  const sand=key==='compare'
  const selected=sand?entries.find(e=>e.media==='sand'):models.find(e=>e.media===key)||models[0]
  page.innerHTML=heading(sand?'Texture comparison':'3D models','Showcase')+
    (sand?'':`<div class="links">${models.map(e=>`<a href="#${e.media}" class="${e===selected?'chosen':''}">${e.title}</a>`).join('')}<a href="#entry-gear-model-hold">Gear model pending →</a></div>`)
  const info=sand?$('#sand-info'):$('#study-info')
  info.innerHTML=`<h2>${selected.title}</h2><small>${modelInfo[selected.media]||'Dazil · Equal texture scale'}</small>
    <p>${selected.body}</p><a href="${linkTo(selected)}">View record →</a>`
  if(sand){
    comparison.hidden=false
    openComparison()
  }else{
    modelPanel.hidden=false
    openStudy(selected.media)
  }
}

let navigation=0
async function navigate(){
  const version=++navigation
  setMenu(false)
  document.body.classList.remove('filtering')
  closeStudy()
  modelPanel.hidden=comparison.hidden=true
  let [key,query]=location.hash.slice(1).split('?')
  const params=new URLSearchParams(query)
  if(key.startsWith('build-')){
    params.set('build',builds.find(b=>slug(b)===key.slice(6))||'')
    key='inventory'
  }
  try{
    const loading=setTimeout(()=>{if(version===navigation)page.innerHTML='<p>Loading records…</p>'},180)
    try{await prepare(key)}finally{clearTimeout(loading)}
  }catch{
    if(version===navigation){
      page.innerHTML='<p>The inventory could not load.</p><button id="retry">Retry</button>'
      $('#retry').onclick=navigate
    }
    return
  }
  if(version!==navigation)return
  const entry=key.startsWith('entry-')?byId.get(key.slice(6)):null
  const model=models.some(e=>e.media===key)
  if(entry)detail(entry)
  else if(model||key==='study'||key==='compare')mediaPage(key)
  else if(key==='places')areaIndex()
  else if(key==='roadmap')roadmap()
  else if(['inventory','archive','backlog','gallery'].includes(key)||areas.has(key)||Object.hasOwn(topics,key))inventory(key,params)
  else{key='overview';overview()}
  sidebar.querySelector('details').open=areas.has(key)&&route.includes(areas.get(key))
  const selected=entry?topicKey(entry.topic):model?'study':key
  for(const a of sidebar.querySelectorAll('a')){
    if(a.hash==='#'+selected)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
  }
  document.title=(entry?.title||labels[selected]||areas.get(selected)||'Overview')+' · Project Animus'
  window.scrollTo(0,0)
}
sidebar.onclick=event=>{if(event.target.closest('a'))setMenu(false)}
window.addEventListener('hashchange',navigate)
navigate()
