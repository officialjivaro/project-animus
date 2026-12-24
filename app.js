const $ = selector => document.querySelector(selector)
const page = $('#page')
const menu = $('#menu')
const sidebar = $('#sidebar')
const modelPanel = $('#model-panel')
const comparison = $('#comparison')
const esc = text => text.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const navLinks = keys => keys.map(key=>`<a href="#${key}">${labels[key]||areas.get(key)}</a>`).join('')
sidebar.innerHTML = `
  ${navLinks(['overview','inventory','roadmap','archive'])}
  <h2>Showcase</h2>${navLinks(['study','compare','latest-assets','gears'])}
  <h2>Explore</h2>${navLinks(['places'])}
  <details><summary>Jump to area</summary><div class="area-links">${navLinks([...areas.keys()])}</div></details>
  <h2>Systems</h2>${navLinks(['story','combat','items','gear-equipment','character-equipment','enemies','ui','textures','rendering','unreal'])}`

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
    <time>${dateLabel(entry)}</time>
    <div><strong>${entry.title}</strong><small>${buildName[entry.build]} &nbsp; / &nbsp; ${entry.area==='Systems'?entry.topic:entry.area}</small></div>
    ${status(entry)}<i>›</i></a>`
}
function overview(){
  const shortcuts=[
    ['study','3D models','Orbit three original studies'],
    ['places','Area progress','Explore the opening arc'],
    ['compare','Texture slider','Compare the Dazil sand'],
    ['roadmap','Roadmap','Follow the next milestones']
  ]
  page.innerHTML=`<div class="hero"><a class="landmark" href="#tower" aria-label="Inspect the Dazil tower in 3D"><i class="spire"></i><span>Dazil tower &nbsp; ↗</span></a>
    <small>Xenogears &nbsp; / &nbsp; Fan enhancement project</small>
    <h1>Project<br><em>Animus</em></h1>
    <p>Explore the rebuilt environments, revised battles and expanded story of Xenogears.</p>
    <a class="primary" href="#inventory">Browse all ${entries.length} records <b>❯</b></a></div>
    <div class="shortcuts">${shortcuts.map(([key,title,body])=>`
      <a href="#${key}"><strong>${title}</strong><span>${body}</span><i>↗</i></a>`).join('')}</div>
    <div class="subhead"><h2>Latest changes</h2><a href="#archive">Full journal →</a></div>
    ${entries.slice(0,6).map(record).join('')}
    <div class="subhead"><h2>Explore by system</h2></div>
    <div class="links">${navLinks(Object.keys(topics).filter(k=>k!=='roadmap-notes'))}</div>`
}
function areaIndex(){
  page.innerHTML=heading('Areas')+`<div class="grid">${Array.from(areas,([key,name])=>{
    const work=entries.filter(e=>e.area===name)
    return `<a href="#${key}"><small>${work.length} records</small><h2>${name}</h2>${work[0].title} ↗</a>`
  }).join('')}</div>`
}
function roadmap(){
  page.innerHTML=heading('Roadmap')+`<div class="tracks">${milestones.map(([name,ids])=>`
    <section><h2>${name}</h2>${ids.map(id=>{
      const e=byId.get(id)
      return `<a href="${linkTo(e)}" class="node ${slug(progress(e))}"><strong>${e.title}</strong>${status(e)}</a>`
    }).join('')}</section>`).join('')}</div>
    <div class="subhead"><h2>Story & world plans</h2></div>${entries.filter(e=>e.topic==='Story').map(record).join('')}`
}
function detail(e){
  const areaLink=e.area==='Systems'?'':`<a href="#area-${slug(e.area)}">${e.area} →</a>`
  page.innerHTML=heading(e.title,e.topic+' / '+dateLabel(e))+`
    <article>${status(e)} <small>${buildName[e.build]} · ${e.area}</small>
    <p>${e.body}</p>
    ${e.media?`<a class="primary" href="${studyLink(e)}">${e.media==='sand'?'Compare textures':'Open 3D study'} →</a>`:''}
    <div class="links"><a href="#${topicKey(e.topic)}">All ${e.topic} →</a>${areaLink}<a href="#archive">Journal →</a></div></article>
    <div class="subhead"><h2>Related records</h2></div>
    ${entries.filter(other=>other.id!==e.id&&(other.topic===e.topic||(e.area!=='Systems'&&e.area===other.area))).slice(0,6).map(record).join('')}`
}
function mediaPage(key){
  const sand=key==='compare'
  const selected=sand?entries.find(e=>e.media==='sand'):models.find(e=>e.media===key)||models[0]
  page.innerHTML=heading(sand?'Texture comparison':'3D models','Showcase')+
    (sand?'':`<div class="links">${models.map(e=>`<a href="#${e.media}" class="${e===selected?'chosen':''}">${e.title}</a>`).join('')}<a href="#gears">Gear model pending →</a></div>`)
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

function dropdown(name,placeholder,values,filters){
  return `<select name="${name}" aria-label="${placeholder}"><option value="">${placeholder}</option>
    ${values.map(value=>`<option value="${value}" ${filters[name]===value?'selected':''}>${name==='build'?buildName[value]:value}</option>`).join('')}</select>`
}
function inventory(key,params){
  const filters=Object.fromEntries(params)
  const scope={area:areas.get(key),topic:topics[key]}
  document.body.classList.add('filtering')
  const title=scope.area||labels[key]
  const list=entries.filter(e=>(!scope.area||scope.area===e.area)&&(!scope.topic||scope.topic===e.topic))
  const values=field=>[...new Set(list.map(e=>e[field]))].sort()
  const media=list.filter(e=>e.media)
  const local=scope.area||scope.topic
  page.innerHTML=heading(title,local?'Inventory':'Project Animus')+
    (local?`<div class="links"><a href="#inventory">All records</a>
      ${media.map(e=>`<a class="chosen" href="${studyLink(e)}">${e.media==='sand'?'Compare':'3D'} · ${e.title} ↗</a>`).join('')}</div>`:'')+
    `<form id="filters">
      <input type="search" name="q" placeholder="Search ${title.toLowerCase()}" aria-label="Search records" value="${esc(filters.q||'')}">
      ${scope.area?'':dropdown('area','All areas',values('area'),filters)}
      ${scope.topic?'':dropdown('topic','All categories',values('topic'),filters)}
      ${dropdown('state','All statuses',['Unfinished',...values('state')],filters)}
      ${dropdown('build','All builds',values('build'),filters)}
      <button type="reset">Clear</button>
    </form><p id="count" aria-live="polite"></p><div id="results"></div>`
  const form=$('#filters')
  function update(){
    const query=new URLSearchParams()
    for(const [name,value] of new FormData(form))if(value)query.set(name,value)
    const criteria=Object.fromEntries(query)
    const result=list.filter(e=>matches(e,criteria))
    $('#count').textContent=result.length+' of '+list.length+' records · Newest first'
    let lastDay=''
    $('#results').innerHTML=result.map(e=>{
      const group=key==='archive'&&lastDay!==e.date?`<h2 class="day">${dateLabel(e)}</h2>`:''
      lastDay=e.date
      return group+record(e)
    }).join('')||'<p>No matches. Clear the filters to see all records in this section.</p>'
    const hash='#'+key+(query.size?'?'+query:'')
    if(location.hash!==hash)history.replaceState(null,'',hash)
  }
  form.oninput=update
  form.onsubmit=event=>event.preventDefault()
  form.onreset=event=>{
    event.preventDefault()
    for(const control of form.querySelectorAll('input,select'))control.value=''
    update()
  }
  update()
}
function navigate(){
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
  const entry=key.startsWith('entry-')?byId.get(key.slice(6)):null
  const model=models.some(e=>e.media===key)
  if(entry)detail(entry)
  else if(model||key==='study'||key==='compare')mediaPage(key)
  else if(key==='places')areaIndex()
  else if(key==='roadmap')roadmap()
  else if(key==='inventory'||key==='archive'||areas.has(key)||Object.hasOwn(topics,key))inventory(key,params)
  else{key='overview';overview()}
  sidebar.querySelector('details').open=areas.has(key)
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
