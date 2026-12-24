// Keep links, filters and result pages shareable, including when opened from disk.
const perPage=36
const pretty=n=>n.toLocaleString('en-US')
const choices={
  inventory:[['backlog','Open work'],['locations','Fields'],['resources','Asset index'],['gallery','Material gallery'],['archive','Dated changes']],
  gears:['Gear profile','Revised stats','Battle values','Gear appearance','Backlog'],
  'gear-equipment':['Starting loadout','Revised starting parts','Engine','Frame','Part','Gear armour','Gear weapon','Gear ammunition'],
  'character-equipment':['Character stats','Equipment','Armour revision','Accessory revision','Glove','Gun','Sword','Whip','Rod'],
  enemies:['Enemy','Boss','Enemy variant','Additional enemy'],
  combat:['Deathblow','Condition','Buff','Command','Gear special','Gear move'],
  items:['Healing item','Accessory','Rare drop','Item source','Drop revision'],
  story:['Story option','Translation','Backlog'],
  resources:['Model','Texture','Surface','Portrait','Field sprite','Battle sprite']
}
function shortcuts(key,list,filters){
  const links=[]
  const jump=(target,text,active=false)=>links.push(`<a href="#${target}" class="${active?'chosen':''}">${esc(text)}</a>`)
  if(key==='backlog')jump('roadmap','Roadmap')
  for(const option of choices[key]||[]){
    if(Array.isArray(option))jump(...option)
    else if(list.some(e=>e.kind===option))jump(key+'?kind='+encodeURIComponent(option),option,filters.kind===option)
  }
  if(key==='gears')jump('gear-equipment?kind=Starting+loadout','Starting loadouts →')
  if(key==='gear-equipment')jump('gears','Gear models →')
  if(key==='textures'||key==='latest-assets')jump('gallery','Material gallery →')
  if(areas.has(key)){
    for(const type of ['Field','Enemy','Material','Backlog','Change note'])if(list.some(e=>e.kind===type))jump(key+'?kind='+encodeURIComponent(type),type,filters.kind===type)
  }
  if(!['inventory','archive'].includes(key))for(const e of list.filter(e=>e.media))jump(studyLink(e), (e.media==='sand'?'Compare':'3D')+' · '+e.title)
  return `<div class="links shortcuts-list">${links.join('')}</div>`
}
function dropdown(name,placeholder,values,filters){
  if(values.length<2)return ''
  return `<select name="${name}" aria-label="${placeholder}"><option value="">${placeholder}</option>
    ${values.map(value=>`<option value="${esc(value)}" ${filters[name]===value?'selected':''}>${esc(name==='build'?buildName[value]:value)}</option>`).join('')}</select>`
}
function materialCard(e){
  return `<a href="${linkTo(e)}"><img loading="lazy" decoding="async" alt="" src="${mediaURL(e.image)}"><small>${esc(e.area)} / Preview</small><strong>${esc(e.title)}</strong></a>`
}
function galleryStrip(list){
  return `<div class="swatches">${list.map(materialCard).join('')}</div>`
}
function sectionRows(key){
  if(key==='archive')return journal
  if(key==='backlog')return catalog.filter(e=>e.kind==='Backlog')
  if(key==='gallery')return gallery
  if(key==='latest-assets')return [...models,...gallery]
  if(key==='inventory')return catalog
  const area=areas.get(key)
  const list=catalog.filter(e=>area?inArea(e,area):e.topic===topics[key])
  const priority=choices[key]||[]
  const rank=e=>e.media?-2:e.kind==='Milestone'?-1:priority.includes(e.kind)?priority.indexOf(e.kind):e.key?100:20
  return list.sort((a,b)=>rank(a)-rank(b))
}
function inventory(key,params){
  const filters=Object.fromEntries(params)
  document.body.classList.add('filtering')
  const category=key==='collection'
  const subset=category?catalog.filter(e=>e.topic===filters.topic&&e.kind===filters.kind):null
  const title=category?subset[0]?.kind||'Collection':areas.get(key)||labels[key]
  const list=subset||sectionRows(key)
  const values=field=>[...new Set(list.flatMap(e=>field==='area'&&e.places?.length?e.places:e[field]))].sort()
  const context={
    resources:'Original asset measurements and scene links. The index contains no extracted game artwork.',
    backlog:'Open tasks from the project backlog. Planned work and changes still being checked appear together here.',
    archive:'Dated project milestones and player-facing change notes. Reported changes reflect the entry date.',
    gears:'Open a Gear profile to compare the original specifications with proposed changes. A public 3D Gear model is still pending.',
    'gear-equipment':'Choose a starting loadout to see the frame, engine, armour and all three slots. Design entries show proposed changes.',
    inventory:'Browse project work and original game data. Choose Unfinished under status to see work still in progress.'
  }
  page.innerHTML=heading(esc(title),category?esc(subset[0]?.topic||'Project Animus'):'Project Animus')+
    (context[key]?`<p class="guide">${context[key]}</p>`:'')+
    (category?'<div class="links"><a href="#'+topicKey(subset[0]?.topic)+'">‹ '+esc(subset[0]?.topic||'Home')+'</a></div>':shortcuts(key,list,filters))+`<form id="filters">
      <input type="search" name="q" placeholder="Search ${esc(title.toLowerCase())}" aria-label="Search records" value="${esc(filters.q||'')}">
      ${areas.has(key)?'':dropdown('area','All areas',values('area'),filters)}
      ${dropdown('topic','All categories',values('topic'),filters)}
      ${dropdown('kind','All types',values('kind'),filters)}
      ${dropdown('state','All statuses',[...(list.some(unfinished)?['Unfinished']:[]),...values('state')],filters)}
      ${dropdown('build','All builds',values('build'),filters)}
      <button type="reset">Clear</button>
    </form><div id="count" aria-live="polite"></div><div id="results"></div>`
  const form=$('#filters')
  function update(requested=1){
    const query=new URLSearchParams()
    for(const [name,value] of new FormData(form))if(value)query.set(name,value)
    if(category){query.set("topic",filters.topic||"");query.set("kind",filters.kind||"")}
    if(key==='resources'&&/^\d+$/.test(filters.field))query.set('field',filters.field)
    const criteria=Object.fromEntries(query)
    const result=query.size?list.filter(matchQuery(criteria)):list
    const pages=Math.max(1,Math.ceil(result.length/perPage))
    const current=Math.min(pages,Math.max(1,Math.floor(+requested)||1))
    const offset=(current-1)*perPage
    const rows=result.slice(offset,offset+perPage)
    const address=n=>{
      const q=new URLSearchParams(query)
      if(n>1)q.set('page',n)
      return '#'+key+(q.size?'?'+q:'')
    }
    const pager=pages>1?`<div class="pager">
      ${current>1?`<a href="${address(current-1)}">← Prev</a>`:''}
      <span>Page ${current} / ${pages}</span>
      ${current<pages?`<a href="${address(current+1)}">Next →</a>`:''}</div>`:''
    $('#count').innerHTML=(criteria.field?'Field '+criteria.field+' · ':'')+`<span>${pretty(result.length)} of ${pretty(list.length)} records</span>`+pager
    let lastDay=''
    $('#results').innerHTML=!rows.length?'<p>No matches. Clear the filters to browse this section.</p>':
      (rows.every(e=>e.image)?galleryStrip(rows):rows.map(e=>{
        const group=key==='archive'&&lastDay!==e.date?`<h2 class="day">${dateLabel(e)}</h2>`:''
        lastDay=e.date
        return group+record(e)
      }).join(''))+pager
    const hash=address(current)
    if(location.hash!==hash)history.replaceState(null,'',hash)
    for(const a of page.querySelectorAll('.shortcuts-list a')){
      const type=new URLSearchParams(a.hash.split('?')[1]).get('kind')
      a.classList.toggle('chosen',!!type&&type===criteria.kind)
    }
  }
  let timer
  form.oninput=event=>{
    clearTimeout(timer)
    if(event.target.name==='q')timer=setTimeout(()=>{if(form.isConnected)update()},110)
    else update()
  }
  form.onsubmit=event=>{event.preventDefault();clearTimeout(timer);update()}
  form.onreset=event=>{
    event.preventDefault()
    clearTimeout(timer)
    delete filters.field
    for(const control of form.querySelectorAll('input,select'))control.value=''
    update()
  }
  update(filters.page)
}
