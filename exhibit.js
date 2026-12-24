// The public gallery and the local collection share navigation and permanent links.
const exhibits=['areas','gears','characters','items','combat','enemies','story','models','notes']
const mainSections=['areas','gears','characters','combat','items','enemies','story']
const studyNames={tower:'Dazil Tower',sunny:'Sunny Homestead',trail:'Woodland Path',workshop:'Workshop · First design','workshop-v2':'Citan’s Workshop',outbuilding:'Storage Shed'}
const displayOrder=['workshop-v2','trail','sunny','tower','outbuilding','workshop']
const cover=id=>mediaURL('media/view-'+id+'.webp')
const sceneHref=id=>'#scene-'+id
function studyCards(ids){
  return `<div class="studies">${ids.map(id=>`<a class="studyCard card-${id}" href="#${id==='workshop-v2'?'workshop-compare':id}">
    <div class="art"><img src="${cover(id)}" alt=""><b>${id==='workshop-v2'?'3D · Compare':'3D'}</b></div>
    <div><small>${esc(models.find(m=>m.media===id).area)}</small><h3>${studyNames[id]}</h3><i>↗</i></div></a>`).join('')}</div>`
}
function overview(){
  page.innerHTML=`<section class="hero">
    <a class="landmark" href="#tower" aria-label="Explore the Dazil tower"><i class="spire"></i><span>Dazil Tower ↗</span></a>
    <small>Xenogears &nbsp; / &nbsp; A fan project</small><h1>Project<br><em>Animus</em></h1>
    <p>From the timber houses of Lahan to the sands of Dazil, explore a world being rebuilt by hand.</p>
    <a class="primary" href="#${Library.ready?'scene-field:15':'workshop-compare'}">${Library.ready?'Explore Mountain Path':'Compare in 3D'} <b>↗</b></a>
    <a class="inlineLink" href="#${Library.ready?'scene-battle-gear:2':'models'}">${Library.ready?'View Weltall':'3D gallery'} →</a>
  </section>
  <div class="subhead"><h2>Explore in 3D</h2><a href="#models">Full gallery →</a></div>
  ${studyCards(displayOrder.slice(0,3))}
  <div class="subhead"><h2>Before &amp; after</h2><a href="#compare">Compare the sand →</a></div>
  <a href="#compare" class="sandBanner"><div><small>DAZIL</small><h2>A desert without seams</h2><span>Drag across the dunes to see what changed →</span></div></a>
  <div class="subhead"><h2>Inside the project</h2></div>
  <div class="collection">${[['areas','Places'],['gears','Gears'],['characters','Characters'],['combat','Combat'],['story','Story'],['roadmap','Roadmap']].map(([key,v])=>`<a href="#${key}">${v}<i>↗</i></a>`).join('')}</div>`
}
const areaRoutes={lahan:1,'mountain-path':15,'citan-s-house':17,workshop:21,'black-moon-forest':22,dazil:29,desert:46,'world-map':'world:0',woodland:'trail'}
function locationTarget(id){
  const dest=areaRoutes[id]
  return dest==='trail'?'trail':dest?'scene-'+(typeof dest==='number'?'field:'+dest:dest):null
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
  const priority=e=>order.includes(e[0])?order.indexOf(e[0]):/^(Battle Gear|Gear |Opponent|Arena fighter|Area |Battlefield) *\d/.test(e[1])?20:10
  scenes.sort((a,b)=>priority(a)-priority(b)||(key==='areas'?parseInt(a[0].split(':')[1])-parseInt(b[0].split(':')[1]):compareNames(a,b)))
  box.innerHTML=`<div class="browse"><input type="search" id="sceneSearch" placeholder="Find ${key==='areas'?'a place':key==='gears'?'a Gear':key==='enemies'?'an enemy':'a battlefield'}" aria-label="Search models">
    ${types.length>1?`<select aria-label="Collection" id="collection"><option value="">All</option>${types.map(([t,l])=>`<option value="${t}">${l}</option>`).join('')}</select>`:''}
    <span id="matches"></span></div><div id="sceneResults"></div>`
  const search=$('#sceneSearch'),filter=$('#collection')
  search.value=params.get('q')||''
  if(filter)filter.value=params.get('set')||''
  function show(n=1){
    const q=normalize(search.value).trim(),group=filter?.value
    const rows=scenes.filter(([id,title])=>(!group||id.startsWith(group+':'))&&normalize(title+' '+id).includes(q))
    const limit=30,max=Math.ceil(rows.length/limit),num=Math.max(1,Math.min(max,parseInt(n)||1))
    const link=page=>{
      const query=new URLSearchParams()
      if(q)query.set('q',search.value)
      if(group)query.set('set',group)
      if(page>1)query.set('page',page)
      return '#'+key+(query.size?'?'+query:'')
    }
    const pager=max>1?`<div class="pager">${num>1?`<a href="${link(num-1)}">← Prev</a>`:''} ${num} / ${max} ${num<max?`<a href="${link(num+1)}">Next →</a>`:''}</div>`:''
    $('#matches').textContent=pretty(rows.length)+(key==='areas'?' places':' models')
    $('#sceneResults').innerHTML=pager+`<div class="collection">${rows.slice((num-1)*limit,num*limit).map(([id,name])=>{
      const [type,index,variant]=id.split(':')
      const extra=byName.get(name)>1?' · '+index+(variant?'–'+variant:''):''
      return `<a href="${sceneHref(id)}"><span><small>${types.find(t=>t[0]===type)[1]}${extra}</small>${esc(name)}</span><i>↗</i></a>`
    }).join('')||'<p>No matches. Try a shorter name.</p>'}</div>`+pager
    if(location.hash!==link(num))history.replaceState(null,'',link(num))
  }
  search.oninput=()=>show()
  if(filter)filter.onchange=()=>show()
  show(params.get('page'))
}
function jumpCards(items){
  return '<div class="collection">'+items.map(([url,title,desc])=>`<a href="#${url}"><span>${esc(title)}${desc?`<small>${esc(desc)}</small>`:''}</span><i>↗</i></a>`).join('')+'</div>'
}
function exhibition(key,params){
  const title=labels[key]
  const local=Library.ready
  const notice=local?'':`<div class="localTip">These 3D views use your local Project Animus files. <a href="#models">Browse the public 3D gallery →</a></div>`
  page.innerHTML=heading(title,key==='gears'?'Model gallery':'Project Animus')
  if(key==='models'){
    page.innerHTML+=studyCards(displayOrder)+`<div class="subhead"><h2>Materials</h2><a href="#gallery">View all →</a></div>`+galleryStrip(gallery.slice(0,6))
    return
  }
  if(key==='notes'){
    page.innerHTML+=jumpCards([['archive','Journal'],['roadmap','Roadmap'],['backlog','Open work'],['ui','Menus & interface'],['rendering','Lighting & shadows'],['unreal','Unreal Engine'],['audio','Sound'],['player-features','Player features'],['performance','Performance'],['engine','Engine'],['inventory','Search everything'],['resources','Asset index']])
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
    page.innerHTML+=jumpCards(party.map(e=>['entry-'+e.id,e.title,catalog.filter(d=>d.kind==='Deathblow'&&d.stats?.Character===e.title).map(d=>d.title).slice(0,2).join(' · ')]))+`<div class="subhead"><h2>Equipment</h2></div>`+
      jumpCards([['character-equipment','Weapons & armour'],['collection?topic=Characters&kind=Backlog','Character art in progress']])
    return
  }
  if(key==='items'){
    page.innerHTML+=jumpCards([['character-equipment','Character equipment'],['gear-equipment','Gear equipment'],...['Healing item','Accessory','Special item','Doll','Elemental ring','Boss reward','Rare drop','Item source','Drop revision'].map(k=>['collection?topic=Items&kind='+encodeURIComponent(k),({'Accessory':'Accessories','Item source':'Where to find items','Drop revision':'Planned drop changes'})[k]||k+'s'])])
    return
  }
  if(key==='areas'&&!local)page.innerHTML+=studyCards(['sunny','workshop-v2','tower'])+'<div class="subhead"><h2>Area dioramas</h2></div>'
  if(key==='combat')page.innerHTML+=jumpCards(['Command','Deathblow','Gear move','Gear special','Condition','Buff','Battle terrain'].map(k=>['collection?topic=Combat&kind='+encodeURIComponent(k),k==='Battle terrain'?k:k+'s']))+'<div class="subhead"><h2>Battlefields</h2></div>'
  if(key==='enemies')page.innerHTML+=jumpCards([['collection?topic=Enemies&kind=Enemy','Enemy guide','Moves, locations & drops'],['collection?topic=Enemies&kind=Boss','Bosses']])+'<div class="subhead"><h2>3D models</h2></div>'
  page.innerHTML+=notice+'<div id="sceneList"></div>'
  sceneIndex(key,params)
}
