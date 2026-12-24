const $ = selector => document.querySelector(selector)
const page = $('#page')
const menu = $('#menu')
const sidebar = $('#sidebar')
const modelPanel = $('#model-panel')
const comparison = $('#comparison')
const esc = text => String(text).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const navLinks = keys => keys.map(key=>`<a href="#${key}">${esc(labels[key]||areas.get(key))}</a>`).join('')
$('#primary').innerHTML=navLinks(mainSections)
sidebar.innerHTML=navLinks(['overview','models','gallery','compare','gear-equipment','character-equipment','roadmap','archive','backlog','notes','inventory'])
function setMenu(open){
  sidebar.hidden=!open
  menu.setAttribute('aria-expanded',String(open))
}
menu.onclick=()=>setMenu(sidebar.hidden)
document.addEventListener('keydown',e=>{if(e.key==='Escape')setMenu(false)})
document.addEventListener('click',e=>{if(!sidebar.contains(e.target)&&!menu.contains(e.target))setMenu(false)})
function heading(title,section='Project Animus'){
  return `<div class="heading"><div><small>${section}</small><h1>${title}</h1></div><a href="#overview">Home ↗</a></div>`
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
function roadmap(){
  page.innerHTML=heading('Roadmap')+`<div class="tracks">${milestones.map(([name,ids])=>`
    <section><h2>${name}</h2>${ids.map(id=>{
      const e=byId.get(id)
      return `<a href="${linkTo(e)}" class="node ${slug(progress(e))}"><strong>${e.title}</strong>${status(e)}</a>`
    }).join('')}</section>`).join('')}</div>
    <div class="subhead"><h2>Story & world plans</h2></div>${entries.filter(e=>e.topic==='Story').map(record).join('')}`
}

function properties(stats){
  if(!stats)return ''
  return `<dl class="stats">${Object.entries(stats).map(([key,value])=>
    `<div class="${String(value).length>65?'wide':''}"><dt>${esc(key)}</dt><dd>${esc(value)}</dd></div>`
  ).join('')}</dl>`
}
function moveTable(rows){
  if(!rows?.length)return ''
  return `<h2>Moves</h2><div class="scroll"><table><thead><tr>${['Move','Hits','Power','Element','Status','Target','Frequency'].map(h=>`<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
}
function mediaPage(key){
  const sand=key==='compare'
  const selected=sand?entries.find(e=>e.media==='sand'):models.find(e=>e.media===key)||models[0]
  page.innerHTML=heading(sand?'Dazil sand':studyNames[selected.media],sand?'Before & after':'3D gallery')+
    (sand?'':'<div class="links"><a href="#models">‹ All models</a>'+ (selected.media.startsWith('workshop')?'<a href="#workshop-compare">Compare both versions →</a>':'')+'</div>')
  const info=sand?$('#sand-info'):$('#study-info')
  info.innerHTML=`<h2>${sand?selected.title:selected.area}</h2>
    <p>${selected.body}</p><a href="${linkTo(selected)}">About this work →</a>`
  if(sand){
    comparison.hidden=false
    openComparison()
  }else{
    modelPanel.hidden=false
    openStudy(selected.media)
  }
}


function detail(e){
  const character=e.kind==='Character stats'
  const canonical=character?'characters':e.kind==='Backlog'?'backlog':e.kind==='Change note'?'archive':e.kind==='Field'?'areas':e.image?'gallery':topicKey(e.topic)
  const focus=e.kind==='Field'?'field:'+e.stats.Field:e.kind==='Model'?e.nativeKey:null
  const direct=focus?sceneHref(focus)+(e.kind==='Model'?'?part='+e.key:''):e.media?studyLink(e):null
  const version=direct?`<a class="primary" href="${direct}">${e.media==='sand'?'Compare':'Open 3D view'} ↗</a>`:''
  const body=e.body&&e.kind!=='Field'?`<p>${esc(e.body)}</p>`:''
  const guide=e.state==='Design'?'Planned change':e.state==='Reference'?'Original game':e.state
  const model=e.topic==='Gears'||e.topic==='Gear equipment'?atlas.find(([key,name])=>key.startsWith('battle-gear:')&&name.toLowerCase()===e.title.toLowerCase()):null
  const more=character?catalog.filter(x=>x.kind==='Deathblow'&&x.stats?.Character===e.title):
    e.kind==='Starting loadout'?catalog.filter(x=>x.kind==='Revised starting parts'&&x.title===e.title):
    e.id==='gear-loadouts'?catalog.filter(x=>x.kind==='Starting loadout'):[]
  const local=areaRoutes[slug(e.area)]
  page.innerHTML=heading(esc(e.title),esc(e.kind))+`<article><a class="back" href="#${canonical}">‹ ${esc(labels[canonical]||e.topic)}</a>
    <small>${esc(guide)}${e.date?' · '+dateLabel(e):''}</small>
    ${e.image?`<img class="material" src="${mediaURL(e.image)}" alt="${esc(e.title)}">`:''}
    ${body}${version}
    ${properties(character?Object.fromEntries(Object.entries(e.stats).filter(([k])=>!['Character','ID'].includes(k))):e.key?{'Asset ID':e.key,...assetStats(e),'Scenes':e.scene.join(', ')||'No scene listed'}:e.stats)}
    ${moveTable(e.moves)}
    ${model?`<a class="primary" href="${sceneHref(model[0])}">View ${esc(e.title)} in 3D ↗</a>`:''}
    ${!direct&&local?`<div class="links"><a href="#${locationTarget(slug(e.area))}">Explore ${esc(e.area)} →</a></div>`:''}
    ${e.kind==='Backlog'||e.state==='Reported'?'':e.title.includes('Weltall')&&!model?'<div class="links"><a href="#scene-battle-gear:2">View Weltall →</a></div>':''}</article>
    ${more.length?`<div class="subhead"><h2>${character?'Deathblows':e.id==='gear-loadouts'?'Starting loadouts':'Revised starting parts'}</h2></div>`+more.map(record).join(''):''}`
}
let navigation=0
async function navigate(){
  const version=++navigation
  setMenu(false)
  document.body.classList.remove('filtering')
  unloadScene()
  unloadScene=()=>{}
  closeStudy()
  modelPanel.hidden=comparison.hidden=true
  let [key,query]=location.hash.slice(1).split('?')
  const params=new URLSearchParams(query)
  if(key.startsWith('build-')){
    params.set('build',builds.find(b=>slug(b)===key.slice(6))||'')
    key='inventory'
  }
  if(key==='places'||key==='locations')key='areas'
  if(key==='study'||key==='latest-assets')key='models'
  if(key.startsWith('area-'))key=locationTarget(key.slice(5))||key
  try{
    const loading=setTimeout(()=>{if(version===navigation)page.innerHTML='<p>Opening…</p>'},160)
    try{await prepare(key)}finally{clearTimeout(loading)}
    if(version!==navigation)return
    if(key==='entry-gear-model-hold'){location.replace('#scene-battle-gear:2');return}
    const entry=key.startsWith('entry-')?byId.get(key.slice(6)):null
    const model=models.some(e=>e.media===key)
    let selected=entry?topicKey(entry.topic):model?'models':key
    if(entry){
      if(['Gears','Gear equipment'].includes(entry.topic))await loadData('atlas')
      if(version!==navigation)return
      detail(entry)
    }else if(key.startsWith('scene-')){
      const id=key.slice(6)
      selected=Object.keys(scenesFor).find(k=>scenesFor[k].some(([type])=>id.startsWith(type+':')))||'areas'
      openScene(id,params.get('part'))
    }else if(key==='workshop-compare'){selected='models';workshopComparison()}
    else if(exhibits.includes(key))exhibition(key,params)
    else if(model||key==='compare')mediaPage(key)
    else if(key==='roadmap')roadmap()
    else if(['inventory','archive','backlog','gallery','collection'].includes(key)||areas.has(key)||Object.hasOwn(topics,key))inventory(key,params)
    else{selected='overview';overview()}
    for(const a of document.querySelectorAll('header a')){
      if(a.hash==='#'+selected)a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    document.title=selected==='overview'?'Project Animus · Xenogears':(entry?.title||page.querySelector('h1')?.textContent||labels[selected]||'Home')+' · Project Animus'
    window.scrollTo(0,0)
  }catch(error){
    if(version===navigation){
      page.innerHTML='<p>This section could not load.</p><button id="retry">Retry</button>'
      $('#retry').onclick=navigate
      console.error(error)
    }
  }
}
window.addEventListener('hashchange',navigate)
navigate()
