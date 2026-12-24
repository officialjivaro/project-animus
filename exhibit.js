// The public gallery and the local collection share navigation and permanent links.
const exhibits=['areas','gears','characters','items','combat','enemies','story','models','notes']
const mainSections=['areas','gears','characters','combat','items','enemies','story']
const studyNames=Object.fromEntries(models.map(e=>[e.media,e.title]))
const displayOrder=models.map(e=>e.media)
const cover=id=>mediaURL('media/view-'+id+'.webp')
const sceneHref=id=>'#scene-'+id
function studyCards(ids){
  return `<div class="studies">${ids.map(id=>`<a class="studyCard card-${id}" href="#${id}">
    <div class="art"><img src="${cover(id)}" alt=""><b>3D</b></div>
    <div><small>Reconstruction</small><h3>${studyNames[id]}</h3><i>↗</i></div></a>`).join('')}</div>`
}
function featuredGears(){
  const featured=['Weltall','Vierge','Brigandier']
  return featured.map(name=>atlas.find(([id,n])=>id.startsWith('battle-gear:')&&n===name&&hasPreview(id))||
    atlas.find(([id,n])=>id.startsWith('gear04:')&&n===name&&hasPreview(id)))
    .filter(Boolean).map(([id,name])=>tile(id,name,'Gear')).join('')
}
const portraits=['Fei','Elly','Citan','Bart','Billy','Rico','Emeralda','Chu-Chu','Maria']
function portrait(name){
  const i=portraits.indexOf(name)
  return i<0?'':`<span class="portrait" role="img" aria-label="${esc(name)}" style="background-position:${i%3*50}% ${Math.floor(i/3)*50}%"></span>`
}
function overview(){
  page.innerHTML=`<section class="hero">
    <a class="flagship" href="#scene-battle-gear:2" aria-label="View Weltall"><img src="${artURL('battle-gear:2','a0')}" alt="Weltall"><span>Weltall ↗</span></a>
    <small>Xenogears &nbsp; / &nbsp; A fan project</small><h1>Project<br><em>Animus</em></h1>
    <p>Follow the path out of Lahan and see the Gears, places and people of Xenogears taking shape.</p>
    <a class="primary" href="#scene-battle-gear:2">View Weltall <b>↗</b></a>
    <a class="inlineLink" href="#scene-field:15">Mountain Path →</a>
  </section>
  <div class="subhead"><h2>Explore the world</h2><a href="#areas">All areas →</a></div>
  <div class="studies">${[['field:1','Lahan Village'],['field:15','Mountain Path'],['field:17','Citan’s House']].filter(([id])=>hasPreview(id)).map(([id,name])=>tile(id,name,'Area')).join('')}</div>
  <div class="subhead"><h2>Gears</h2><a href="#gears">All Gears →</a></div>
  <div class="studies">${featuredGears()}</div>
  <div class="subhead"><h2>Meet the party</h2><a href="#characters">Characters →</a></div>
  <a class="lineup" href="#characters">${portraits.map(portrait).join('')}</a>
  <div class="subhead"><h2>Inside the project</h2></div>
  <div class="collection">${[['areas','Areas'],['gears','Gears'],['characters','Characters'],['combat','Combat'],['items','Items'],['enemies','Enemies'],['story','Story'],['roadmap','Roadmap'],['archive','Journal']].map(([key,v])=>`<a href="#${key}">${v}<i>↗</i></a>`).join('')}</div>`
}
const areaRoutes={lahan:1,'mountain-path':15,'citan-s-house':17,workshop:21,'black-moon-forest':22,dazil:29,desert:46,'world-map':'world:0'}
function locationTarget(id){
  const dest=areaRoutes[id]
  return dest?'scene-'+(typeof dest==='number'?'field:'+dest:dest):null
}
const scenesFor={
  areas:[['field','Locations'],['world','World map']],
  gears:[['battle-gear','Battle'],['gear04','Story'],['battling','Arena']],
  combat:[['battle-arena','Battlefields']],
  enemies:[['battle-enemy','Enemy models']]
}
const compareNames=(a,b)=>a[1].localeCompare(b[1],'en',{numeric:true})
function sceneIndex(key,params){
  const box=$('#sceneList')
  const types=scenesFor[key]
  const scenes=atlas.filter(([id])=>types.some(([t])=>id.startsWith(t+':')))
  const byName=new Map()
  for(const [,name] of scenes)byName.set(name,(byName.get(name)||0)+1)
  const order=key==='areas'?['field:1','field:15','field:17','field:21','field:22','field:29']:key==='gears'?['battle-gear:2','gear04:7','battle-gear:6','battle-gear:16','gear04:8','gear04:9']:[]
  const priority=e=>!Library.ready&&!hasPreview(e[0])?50:order.includes(e[0])?order.indexOf(e[0]):plates[e[0]]?.[1]?8:/^(Battle Gear|Gear |Opponent|Arena fighter|Area |Battlefield) *\d/.test(e[1])?20:10
  scenes.sort((a,b)=>priority(a)-priority(b)||(key==='areas'?parseInt(a[0].split(':')[1])-parseInt(b[0].split(':')[1]):compareNames(a,b)))
  box.innerHTML=`<div class="browse"><input type="search" id="sceneSearch" placeholder="Find ${key==='areas'?'a place':key==='gears'?'a Gear':key==='enemies'?'an enemy':'a battlefield'}" aria-label="Search models">
    ${types.length>1?`<select aria-label="Collection" id="collection"><option value="">All</option>${types.map(([t,l])=>`<option value="${t}">${l}</option>`).join('')}</select>`:''}
    ${Library.ready?'':'<select id="availability" aria-label="Show previews"><option value="">With a preview</option><option value="paint">In colour</option><option value="shape">Shape studies</option><option value="all">All, including unfinished</option></select>'}
    <span id="matches"></span></div><div id="sceneResults"></div>`
  const search=$('#sceneSearch'),filter=$('#collection')
  const availability=Library.ready?null:$('#availability')
  if(availability)availability.value=params.get('view')||''
  search.value=params.get('q')||''
  if(filter)filter.value=params.get('set')||''
  function show(n=1){
    const q=normalize(search.value).trim(),group=filter?.value
    const view=availability?.value
    const showView=id=>Library.ready||view==='all'||hasPreview(id)&&(!view||(view==='paint')===!!plates[id][1])
    const candidates=scenes.filter(([id,title])=>(!group||id.startsWith(group+':'))&&normalize(title+' '+id).includes(q))
    const rows=candidates.filter(([id])=>showView(id))
    const limit=18,max=Math.ceil(rows.length/limit),num=Math.max(1,Math.min(max,parseInt(n)||1))
    const link=page=>{
      const query=new URLSearchParams()
      if(q)query.set('q',search.value)
      if(view)query.set('view',view)
      if(group)query.set('set',group)
      if(page>1)query.set('page',page)
      return '#'+key+(query.size?'?'+query:'')
    }
    const pager=max>1?`<div class="pager">${num>1?`<a href="${link(num-1)}">← Prev</a>`:''} ${num} / ${max} ${num<max?`<a href="${link(num+1)}">Next →</a>`:''}</div>`:''
    const unit=key==='areas'?'place':'model'
    $('#matches').textContent=pretty(rows.length)+' '+unit+(rows.length===1?'':'s')
    const empty=candidates.length?'<p class="guide">No previews match these filters. <button id="showAll">Include unfinished work</button></p>':'<p>No matches. Try a shorter name.</p>'
    $('#sceneResults').innerHTML=pager+`<div class="studies catalogue">${rows.slice((num-1)*limit,num*limit).map(([id,name])=>{
      const [type,index,variant]=id.split(':')
      const extra=byName.get(name)>1?' · '+index+(variant?'–'+variant:''):''
      const group=types.find(t=>t[0]===type)[1]+extra
      if(hasPreview(id))return tile(id,name,group)
      const body=`<div><small>${esc(group)}</small><h3>${esc(name)}</h3><small>${Library.ready?'Open model →':'Awaiting a preview'}</small></div>`
      return Library.ready?`<a class="noArt" href="${sceneHref(id)}">${body}</a>`:`<div class="noArt">${body}</div>`
    }).join('')||empty}</div>`+pager
    if(!rows.length&&candidates.length)$('#showAll').onclick=()=>{availability.value='all';show()}
    if(location.hash!==link(num))history.replaceState(null,'',link(num))
  }
  if(availability)availability.onchange=()=>show()
  search.oninput=()=>show()
  if(filter)filter.onchange=()=>show()
  show(params.get('page'))
}
function jumpCards(items){
  return '<div class="collection">'+items.map(([url,title,desc])=>`<a href="#${url}"><span>${esc(title)}${desc?`<small>${esc(desc)}</small>`:''}</span><i>↗</i></a>`).join('')+'</div>'
}
function exhibition(key,params){
  const title=labels[key]

  page.innerHTML=heading(title,key==='gears'?'Model gallery':'Project Animus')
  if(key==='models'){
    page.innerHTML+=jumpCards([['gears','Gears'],['areas','Areas'],['enemies','Enemies'],['combat','Battlefields']])+'<div class="subhead"><h2>Free orbit</h2></div>'+studyCards(displayOrder)
    return
  }
  if(key==='notes'){
    page.innerHTML+=jumpCards([['archive','Journal'],['roadmap','Roadmap'],['backlog','Open work'],['ui','Menus & interface'],['rendering','Lighting & shadows'],['audio','Sound'],['player-features','Player features'],['performance','Performance'],['engine','Engine'],['unreal','Unreal Engine'],['inventory','Search everything'],['resources','Asset index']])
    return
  }
  if(key==='story'){
    page.innerHTML+=jumpCards(entries.filter(e=>e.topic==='Story').map(e=>['entry-'+e.id,e.title,e.state]))+
      '<div class="subhead"><h2>Story & gameplay</h2></div>'+
      jumpCards(catalog.filter(e=>e.kind==='Story option').map(e=>['entry-'+e.id,e.title,e.body]))+
      '<div class="subhead"><h2>Translation</h2></div>'+
      jumpCards([['collection?topic=Story&kind=Translation','Names & meanings'],['collection?topic=Story&kind=Backlog','Plans for the story']])
    return
  }
  if(key==='characters'){
    const party=catalog.filter(e=>e.kind==='Character stats')
    const faces=party.filter(e=>portraits.includes(e.title)),other=party.filter(e=>!portraits.includes(e.title))
    page.innerHTML+='<div class="party">'+faces.map(e=>`<a href="${linkTo(e)}">${portrait(e.title)}<strong>${esc(e.title)} <i>↗</i></strong></a>`).join('')+'</div>'+
      jumpCards(other.map(e=>['entry-'+e.id,e.title]))+`<div class="subhead"><h2>Equipment</h2></div>`+
      jumpCards([['character-equipment','Weapons & armour'],['collection?topic=Characters&kind=Backlog','Character art in progress']])
    return
  }
  if(key==='items'){
    page.innerHTML+=jumpCards([['character-equipment','Character equipment'],['gear-equipment','Gear equipment'],...['Healing item','Accessory','Special item','Doll','Elemental ring','Boss reward','Rare drop','Item source','Drop revision'].map(k=>['collection?topic=Items&kind='+encodeURIComponent(k),({'Accessory':'Accessories','Item source':'Where to find items','Drop revision':'Planned drop changes'})[k]||k+'s'])])
    return
  }
  if(key==='combat')page.innerHTML+=jumpCards(['Command','Deathblow','Gear move','Gear special','Condition','Buff','Battle terrain'].map(k=>['collection?topic=Combat&kind='+encodeURIComponent(k),k==='Battle terrain'?k:k+'s']))+'<div class="subhead"><h2>Battlefields</h2></div>'
  if(key==='enemies')page.innerHTML+=jumpCards([['collection?topic=Enemies&kind=Enemy','Enemy guide','Moves, locations & drops'],['collection?topic=Enemies&kind=Boss','Bosses']])+'<div class="subhead"><h2>3D models</h2></div>'
  page.innerHTML+='<div id="sceneList"></div>'
  sceneIndex(key,params)
}
