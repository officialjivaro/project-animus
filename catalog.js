const slug = label => label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,'')
const topics = {
  'latest-assets':'Latest assets', gears:'Gears', story:'Story', combat:'Combat',
  items:'Items', 'gear-equipment':'Gear equipment', 'character-equipment':'Character equipment',
  enemies:'Enemies', ui:'UI', unreal:'Unreal', rendering:'Rendering',
  textures:'Textures', 'roadmap-notes':'Roadmap'
}
const labels = {
  ...topics, overview:'Overview', inventory:'Inventory', roadmap:'Roadmap', archive:'Journal',
  study:'3D models', compare:'Texture comparison', places:'Areas', ui:'User interface',
  rendering:'Lighting & effects', unreal:'Unreal Engine', story:'Story upgrades'
}
const areas = new Map(route.map(area=>['area-'+slug(area),area]))
const byId = new Map(entries.map(entry=>[entry.id,entry]))
const models = ['tower','sunny','trail'].map(id=>entries.find(e=>e.media===id))
const modelInfo = {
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
  Restored:'Restored', Held:'Held'
}
const progress = entry => completion[entry.state] || 'In progress'
const builds = ['Native','Unreal','Project']
const buildName = {Native:'PC', Unreal:'Unreal', Project:'Project'}
const topicKey = name => Object.keys(topics).find(key=>topics[key]===name)
const linkTo = entry => '#entry-'+entry.id
const studyLink = entry => entry.media==='sand'?'#compare':'#'+entry.media
const dateFormat = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const dateLabel = entry => dateFormat.format(new Date(entry.date))
const normalize = value => value.toLowerCase().replace(/[’']/g,'')
const searchText = new Map(entries.map(e=>[e.id,normalize([
  e.title,e.body,e.area,e.topic,e.state,e.build,buildName[e.build],labels[topicKey(e.topic)]
].join(' '))]))

function matches(entry,filters){
  const text = searchText.get(entry.id)
  return (!filters.build || filters.build===entry.build)
    && (!filters.area || entry.area===filters.area)
    && (!filters.topic || entry.topic===filters.topic)
    && (!filters.state || (filters.state==='Unfinished'
       ? ['In progress','Planned','Held','Preview','Restored'].includes(progress(entry))
       : entry.state===filters.state))
    && normalize(filters.q||'').trim().split(/\s+/).every(word=>text.includes(word))
}
