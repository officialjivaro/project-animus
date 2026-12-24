// The standalone viewer can also read the local collection on loopback.
const Library=(()=>{
  const desktop=location.hostname==='127.0.0.1'&&location.protocol==='http:'
  let lookup
  async function read(type,file,signal,preview=false){
    if(!desktop||!['pack','original'].includes(type)||!/^[\w/.-]+$/.test(file)||file.includes('..')||file.startsWith('/'))throw Error('Invalid library entry')
    const res=await fetch('/'+type+'/'+file+(preview?'?preview':''),{cache:'no-store',signal})
    if(!res.ok)throw Error('Missing file')
    return res.arrayBuffer()
  }
  async function index(){
    if(!lookup){
      const raw=JSON.parse(new TextDecoder().decode(await read('original','catalog.json')))
      if(!Array.isArray(raw.scenes))throw Error('Missing catalogue')
      lookup=new Map(raw.scenes.map(e=>[e.scene_key,e]))
    }
    return lookup
  }
  return {desktop,read,index,ready:desktop}
})()

// Use a single active scene. Drop its resources and pending reads on navigation.
async function openScene(id,part,returnTo){
  const item=atlas.find(r=>r[0]===id)
  if(!item)return exhibition('areas',new URLSearchParams())
  const [family,index]=id.split(':'),field=family==='field',landscape=field||family==='world'||family==='battle-arena'
  const home=field||family==='world'?'areas':family==='battle-arena'?'combat':family==='battle-enemy'?'enemies':'gears'
  const name=item[1]
  const variations=atlas.filter(([key,,,hash,family])=>key!==id&&(Library.ready||hasPreview(key))&&(hash===item[3]||family&&family===item[4])&&home==='gears'&&/^(gear04|battle-gear|battling):/.test(key))
  const label=key=>{
    const [type,n]=key.split(':')
    const count=[item,...variations].filter(e=>e[0].startsWith(type+':')).length
    return (({'battle-gear':'Battle',gear04:'Story',battling:'Arena'})[type]||'View')+(count>1?' '+n:'')
  }
  const variantLinks=home==='gears'?[[id],...variations].sort(([a],[b])=>a.localeCompare(b)).map(([key])=>
    '<a class="'+(key===id?'active':'')+'" href="#scene-'+key+'">'+label(key)+'</a>').join(''):''
  const hatch=['gear04:0','battle-gear:2','gear04:7','battling:0'].includes(id)
  page.innerHTML='<div class="sceneHead"><div><a class="back" href="#'+(returnTo||home)+'">‹ '+esc(labels[home])+'</a><h1>'+esc(name)+'</h1></div>'+
    '<div class="switches">'+variantLinks+(hatch?'<a href="#scene-'+(id==='gear04:7'?'battle-gear:2':'gear04:7')+'">'+(id==='gear04:7'?'Closed hatch':'Open hatch')+'</a>':'')+
    (Library.ready&&item[2]>1?'<select id="objects" aria-label="View individual model"><option value="">Full scene</option></select>':'')+'</div></div>'+
    '<div id="viewport" class="viewport">'+(Library.ready?'<p class="loadText">Opening model…</p>':'')+'</div>'
  const host=$('#viewport')
  if(field&&item[4]?.length){
    const nearby=item[4].map(n=>atlas.find(e=>e[0]==='field:'+n))
      .filter(e=>e&&(Library.ready||hasPreview(e[0])))
    if(nearby.length){
      const links=nearby.map(([key,title])=>hasPreview(key)?tile(key,title,'Nearby'):
        '<a class="noArt" href="'+sceneHref(key)+'">'+esc(title)+' →</a>').join('')
      host.insertAdjacentHTML('afterend','<div class="subhead"><h2>Connected places</h2></div><div class="studies catalogue">'+links+'</div>')
    }
  }
  if(!Library.ready)return showPlates(id,name,home)
  const controller=new AbortController(),signal=controller.signal
  let view
  unloadScene=()=>{controller.abort();view?.close()}
  try{
    const [map]=await Promise.all([Library.index(),loadData('bindings')])
    const source=map.get(id)
    const files=source.individual_model_glbs
    const select=$('#objects')
    if(signal.aborted)return
    if(select){
      files.forEach((f,i)=>select.add(new Option('Model '+(i+1),String(i))))
      select.value=part??''
      select.onchange=()=>location.hash='scene-'+id+(select.value?'?part='+select.value:'')
    }
    if(part?.startsWith('model-'))part=String(files.findIndex(f=>f.includes(part.slice(6))))
    if(select)select.value=part??''
    const isolated=files[part]&&/^\d+$/.test(part)
    const path=isolated?files[part]:source.glb_path
    const scene=Geometry.parse(await Library.read('original',path,signal))
    if(isolated&&family==='world'){
      const partNumber=Number(path.match(/-part-(\d+)/)?.[1])
      if(Number.isInteger(partNumber))for(const n of scene.instances)n.part=partNumber
    }
    if(signal.aborted)return
    host.innerHTML=viewerControls(name)
    view=makeViewport(host,scene,landscape,signal)
    await view.showOriginal()
    const memo=new Map(),packs=new Map()
    const load=path=>Library.read('pack',path,signal)
    let missed=0,changed=0
    const latest=async(o,key)=>{
      const folder=bindings.links[key]
      if(folder){
        const [raw,img]=await Promise.all([load(folder+'/custom.bin'),Library.read('pack',folder+'/custom.rgba',signal,true)])
        signal.throwIfAborted()
        const meta=new DataView(img),w=meta.getUint32(0,true),h=meta.getUint32(4,true)
        const step=Library.desktop?meta.getUint32(8,true):1
        if(!w||!h||!step||Math.ceil(w/step)*Math.ceil(h/step)*4+(Library.desktop?12:8)!==img.byteLength)throw Error('Bad texture size')
        const p=Geometry.custom(raw,w,h)
        view.paint(p,img,w,h,()=>load(folder+'/custom.rgba'),Library.desktop?step:0)
        return [p]
      }
      const manual=bindings.manual?.[key]
      if(manual!==undefined){
        const [vertices,mesh,detail]=await Promise.all(['vertices.bin','mesh.txt','details.bin'].map(name=>load(manual+'/'+name)))
        const merged=new Uint8Array(vertices.byteLength+mesh.byteLength+detail.byteLength)
        merged.set(new Uint8Array(vertices))
        merged.set(new Uint8Array(mesh),vertices.byteLength)
        merged.set(new Uint8Array(detail),vertices.byteLength+mesh.byteLength)
        const revised=Geometry.refine(o.original,{buffer:merged.buffer,at:0,v:vertices.byteLength,m:mesh.byteLength,d:detail.byteLength})
        if(revised)return revised
      }
      const pair=bindings.refinements[key]
      if(!pair)return null
      const [file,row]=pair
      if(!packs.has(file))packs.set(file,Geometry.indexPack(await load(file)))
      return Geometry.refine(o.original,packs.get(file)[row])
    }
    const work=[...new Set(scene.instances.map(o=>o.mesh))]
    for(const mesh of work){
      signal.throwIfAborted()
      const o=scene.instances.find(n=>n.mesh===mesh)
      const hash=o.hash||item[3]
      const key=(field?index+':':'')+hash+':'+o.part
      if(!bindings.links[key]&&!bindings.refinements[key]&&bindings.manual?.[key]===undefined)continue
      try{
        if(!memo.has(key))memo.set(key,await latest(o,key))
        const result=memo.get(key)
        if(result){for(const n of scene.instances)if(n.mesh===mesh)n.latest=result;changed++}
        else missed++
      }catch(e){signal.throwIfAborted();missed++}
    }
    signal.throwIfAborted()
    view.finish(changed,missed)
  }catch(error){
    if(signal.aborted)return
    view?.close()
    host.innerHTML='<div class="connect"><h2>Couldn’t open this view</h2><p>'+esc(error.message)+' · Check the local files or try a browser with 3D graphics enabled.</p><button class="primary">Retry</button></div>'
    host.querySelector('button').onclick=navigate
  }
}
let unloadScene=()=>{}
