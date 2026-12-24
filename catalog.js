const slug = label => label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')
const topics = {
  'latest-assets':'Latest assets', gears:'Gears', story:'Story', combat:'Combat',
  items:'Items', 'gear-equipment':'Gear equipment', 'character-equipment':'Character equipment',
  enemies:'Enemies', ui:'UI', unreal:'Unreal', rendering:'Rendering',
  characters:'Characters', locations:'Locations', 'player-features':'Player features',
  audio:'Audio', performance:'Performance', engine:'Engine', resources:'Asset index',
  textures:'Textures', 'roadmap-notes':'Roadmap'
}
const labels = {
  ...topics, areas:'Areas', models:'3D gallery', notes:'Project notes', overview:'Home', inventory:'Search everything', roadmap:'Roadmap', archive:'Journal',
  gallery:'Materials', backlog:'Open work', study:'3D models', collection:'Collection', compare:'Texture comparison', places:'Areas', ui:'User interface',
  rendering:'Lighting & effects', unreal:'Unreal Engine', story:'Story'
}
const areas = new Map(route.map(area=>['area-'+slug(area),area]))
const byId = new Map()
const catalog = []
const journal = []
const mediaURL = url=>window.embeddedMedia?.[url] || url
const models = ['tower','sunny','trail','workshop-v2','workshop','outbuilding'].map(id=>entries.find(e=>e.media===id))
const modelInfo = {
  workshop:'Workshop · 2,148 triangles',
  'workshop-v2':'Workshop · 2,144 triangles',
  outbuilding:'Citan’s house · 278 triangles',
  tower:'Dazil · 18.63 m tall · 5,520 triangles',
  sunny:'Lahan · Facade component · 3.96 m tall',
  trail:'Woodland · 20 m trail · 1.80 m clear width'
}
const milestones = [
  ['Opening areas',['lahan-day','mountain-signposts','citan-fit','black-moon-forest','world-map-priorities','dazil-square','beyond-dazil']],
  ['Battle & equipment',['weapon-bonuses','gear-stat-rework','fei-s-deathblows','combat-text-restored','enemy-actions']],
  ['Save & load',['100-separate-save-slots','steel-save']],
  ['Unreal traversal',['woodland-path','through-the-workshop-door','unreal-room-loads','packaged-traversal']]
]
const completion = {
  'Available to play':'Installed', Installed:'Installed', Built:'Built',
  'Passed testing':'Tested', 'Fixture passed':'Tested', 'Tested in isolation':'Tested',
  'Fit reviewed':'Tested', Preview:'Preview', Planned:'Planned', Decision:'Planned',
  Restored:'Restored', Held:'Held', Reference:'Reference', Reported:'Reported', Design:'Planned', Withdrawn:'Held'
}
const progress = entry => completion[entry.state] || 'In progress'
const builds = ['Native','Unreal','Project']
const buildName = {Native:'PC', Unreal:'Unreal', Project:'Project', Reference:'Original'}
const topicKey = name => Object.keys(topics).find(key=>topics[key]===name)
const linkTo = entry => '#entry-'+entry.id
const studyLink = entry => entry.media==='sand'?'#compare':'#'+entry.media
const dateFormat = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const dateLabel = entry => entry.date ? dateFormat.format(new Date(entry.date)) : entry.kind
const normalize = value => value.toLowerCase().replace(/[’']/g,'')

const total=summary.rows+summary.census+entries.length+gallery.length
const searchText=new Map()
const newest=(a,b)=>(b.date||'').localeCompare(a.date||'')
function register(rows){
  for(const e of rows){
    e.build??=e.state==='Reference'?'Reference':'Project'
    e.area||='Systems'
    e.kind??=e.media?(e.media==='sand'?'Comparison':'3D study'):'Milestone'
    if(e.area!=='Systems')areas.set('area-'+slug(e.area),e.area)
    byId.set(e.id,e)
    catalog.push(e)
    if(e.date)journal.push(e)
  }
  journal.sort(newest)
}
register(entries)
register(gallery)

const sceneNames={'battle-gear':'Gear battle','battle-arena':'Arena','battle-enemy':'Enemy battle',gear04:'Gear',field:'Field',world:'World map',battling:'Battling'}
function asset([kind,key,first,second,usage,count]){
  const scenes=Array.isArray(usage)?usage:[]
  const links=scenes.filter(s=>s.startsWith('field:')).map(s=>'field-'+s.slice(6)).filter(id=>byId.has(id))
  const places=[...new Set(links.map(id=>byId.get(id).area))]
  if(scenes.some(s=>s.startsWith('world')))places.push('World map')
  const scene=scenes.map(s=>{const [name,...n]=s.split(':');return [sceneNames[name],...n].join(' ')})
  const title=(scene[0]||(!Array.isArray(usage)&&usage)||'Unassigned')+' · '+kind.toLowerCase()+' '+key.slice(-8)
  return {id:'asset-'+key,kind,title,topic:'Asset index',places,area:places[0]||'Systems',links,key,
    state:'Reference',build:'Reference',nativeKey:scenes[0],scene,first,second,count}
}
function assetStats(e){
  if(e.kind==='Model')return {Parts:e.first,Faces:e.second}
  if(e.kind.endsWith('sprite'))return {Poses:e.first??'Unknown',Animations:e.second??'Unknown','Library paintings':e.count}
  return {Dimensions:e.first.join(' × '),[e.kind==='Portrait'?'Palettes':'Faces']:e.second}
}
const loaded={}
function loadData(name){
  if(window[name])return Promise.resolve()
  if(!loaded[name])loaded[name]=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='data/'+name+'.js?v=6'
    script.onload=resolve
    script.onerror=()=>{delete loaded[name];reject(Error(name))}
    document.head.append(script)
  })
  return loaded[name]
}
let coreReady=false,assetsReady=false
async function prepare(key){
  if(key==='areas'||key==='gears'||key==='enemies'||key==='combat'||key.startsWith('scene-')||key.startsWith('area-'))await loadData('atlas')
  if(key.startsWith('scene-')||key==='areas'||key==='gears'||key==='models'||key==='workshop-compare'||key==='notes')return
  if(!key||['overview','study','compare','roadmap','gallery','latest-assets'].includes(key)||models.some(e=>e.media===key))return
  const assets=key==='inventory'||key==='resources'||key.startsWith('entry-asset-')||key.startsWith('build-')
  await Promise.all([loadData('records'),...(assets?[loadData('resources')]:[])])
  if(!coreReady){
    register(records)
    coreReady=true
  }
  if(assets&&!assetsReady){
    register(resources.map(asset))
    window.resources=[]
    assetsReady=true
  }
}

const inArea=(e,name)=>!name||e.area===name||e.places?.includes(name)
const unfinished=e=>e.kind==='Backlog'||['Design','Open','Held','Planned','Decision','Pending','Staged','Under review','Under test','Preview','In progress'].includes(e.state)
function matchQuery(filters){
  const words=normalize(filters.q||'').trim().split(/\s+/).filter(Boolean)
  return e=>{
    if(filters.field&&!e.links?.includes('field-'+filters.field))return false
    if((filters.build&&filters.build!==e.build)||!inArea(e,filters.area)||
       (filters.topic&&e.topic!==filters.topic)||(filters.kind&&e.kind!==filters.kind)||
       (filters.state&&(filters.state==='Unfinished'?!unfinished(e):filters.state!==e.state)))return false
    if(!words.length)return true
    if(!searchText.has(e.id)){
      searchText.set(e.id,normalize([e.title,e.body,e.area,e.topic,e.state,e.kind,e.build,
        buildName[e.build],labels[topicKey(e.topic)],e.key,e.places,e.scene,e.moves,
        ...Object.entries(e.stats||{}).flat()].join(' ')))
    }
    return words.every(word=>searchText.get(e.id).includes(word))
  }
}
