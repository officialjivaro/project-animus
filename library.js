// Files stay on the visitor's machine. The public page only reads selected folders.
const Library=(()=>{
  const desktop=location.hostname==='127.0.0.1'&&location.protocol==='http:'
  let root,lookup
  const paths={original:['shared-assets','models','sources','original-catalog'],pack:['xenogears-main','build','packs','lahan-mesh-pilot']}
  const handles={}
  async function read(type,file,signal,preview=false){
    if(!Object.hasOwn(paths,type)||!/^[\w/.-]+$/.test(file)||file.includes('..')||file.startsWith('/'))throw Error('Invalid library entry')
    signal?.throwIfAborted()
    if(desktop){
      const res=await fetch('/'+type+'/'+file+(preview?'?preview':''),{cache:'no-store',signal})
      if(!res.ok)throw Error('Missing file')
      return res.arrayBuffer()
    }
    let folder=handles[type]||root
    if(!folder)throw Error('No library')
    if(!handles[type]){
      for(const part of paths[type])folder=await folder.getDirectoryHandle(part)
      handles[type]=folder
    }
    const parts=file.split('/'),name=parts.pop()
    for(const p of parts)folder=await folder.getDirectoryHandle(p)
    const handle=await folder.getFileHandle(name)
    signal?.throwIfAborted()
    return (await handle.getFile()).arrayBuffer()
  }
  async function index(){
    if(!lookup){
      const raw=JSON.parse(new TextDecoder().decode(await read('original','catalog.json')))
      if(!Array.isArray(raw.scenes))throw Error('Missing catalogue')
      lookup=new Map(raw.scenes.map(e=>[e.scene_key,e]))
    }
    return lookup
  }
  async function choose(){
    const folder=await window.showDirectoryPicker({mode:'read'})
    root=folder
    lookup=null
    delete handles.original
    delete handles.pack
    if(folder.name==='original-catalog')handles.original=folder
    try{await index()}catch(e){root=null;throw e}
  }
  function prompt(){
    return '<div class="connect"><span class="reticle" aria-hidden="true"></span><h2>Open your local collection</h2><p>This model uses the Project Animus files on your computer. They stay on your device.</p>'+
      (window.showDirectoryPicker?'<button class="primary" id="choose">Choose Project Animus folder</button>':'<p>Open this page in desktop Edge or Chrome to choose your folder.</p>')+
      '<p class="help">Select the project-animus folder or launch Open Animus.cmd from the website folder.</p><p role="alert" id="connection"></p></div>'
  }
  return {desktop,read,index,choose,prompt,get ready(){return desktop||!!root}}
})()

// Use a single active scene. Drop its resources and pending reads on navigation.
async function openScene(id,part,returnTo){
  const item=atlas.find(r=>r[0]===id)
  if(!item)return exhibition('areas',new URLSearchParams())
  const [family,index]=id.split(':'),field=family==='field',landscape=field||family==='world'||family==='battle-arena'
  const home=field||family==='world'?'areas':family==='battle-arena'?'combat':family==='battle-enemy'?'enemies':'gears'
  const name=item[1]
  const variations=atlas.filter(([key,,n,hash])=>key!==id&&hash===item[3]&&home==='gears'&&/^(gear04|battle-gear|battling):/.test(key))
  const label=key=>({'battle-gear':'Battle',gear04:'Story',battling:'Arena'})[key.split(':')[0]]||'View'
  const variantLinks=home==='gears'?[[id],...variations].sort(([a],[b])=>a.localeCompare(b)).map(([key])=>
    '<a class="'+(key===id?'active':'')+'" href="#scene-'+key+'">'+label(key)+'</a>').join(''):''
  const hatch=['gear04:0','battle-gear:2','gear04:7'].includes(id)
  page.innerHTML='<div class="sceneHead"><div><a class="back" href="#'+(returnTo||home)+'">‹ '+esc(labels[home])+'</a><h1>'+esc(name)+'</h1></div>'+
    '<div class="switches">'+variantLinks+(hatch?'<a href="#scene-'+(id==='gear04:7'?'battle-gear:2':'gear04:7')+'">'+(id==='gear04:7'?'Closed hatch':'Open hatch')+'</a>':'')+
    (item[2]>1?'<select id="objects" aria-label="View individual model"><option value="">Full scene</option></select>':'')+'</div></div>'+
    '<div id="viewport" class="viewport">'+(Library.ready?'<p class="loadText">Opening model…</p>':Library.prompt())+'</div>'
  const host=$('#viewport')
  if(!Library.ready){
    const choose=$('#choose')
    if(choose)choose.onclick=async()=>{
      try{await Library.choose();if(host.isConnected)navigate()}
      catch(e){if(e.name!=='AbortError'&&host.isConnected)$('#connection').textContent='Choose the project folder that contains shared-assets and xenogears-main.'}
    }
    return
  }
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

// Public comparison using both authored versions, the same camera and shared images.
async function workshopComparison(){
  page.innerHTML=`<div class="sceneHead"><div><a class="back" href="#models">‹ 3D gallery</a>
    <h1>Citan’s Workshop</h1></div><span>First design &nbsp; / &nbsp; Revised stonework</span></div>
    <div id="viewport" class="viewport"><p class="loadText">Opening the workshop…</p></div>
    <p class="caption">Drag the white line across the steps and doorway. In the first design each stone stretched to fit the wall. The new stones keep their size from the steps to the doorposts.</p>`
  const host=$('#viewport'),controller=new AbortController()
  let view
  unloadScene=()=>{controller.abort();view?.close()}
  try{
    const images=[],ids=new Map()
    async function parts(id){
      if(!studies[id]){
        if(typeof embeddedStudies!=='undefined')embeddedStudies[id]()
        else await new Promise((resolve,reject)=>{
          const script=document.createElement('script')
          script.src=id+'.js?v=6';script.onload=resolve;script.onerror=reject
          document.head.append(script)
        })
      }
      const results=[]
      for(const [raw,url,mirror] of studies[id]){
        const bytes=Uint8Array.from(atob(raw),ch=>ch.charCodeAt(0))
        if(!ids.has(url)){
          const res=await fetch(mediaURL(url),{signal:controller.signal})
          if(!res.ok)throw Error('Missing image')
          ids.set(url,images.length)
          images.push(await res.blob())
        }
        results.push({data:new Float32Array(bytes.buffer),image:ids.get(url),tint:[1,1,1,1],lit:true,mask:.1,mirror})
      }
      return results
    }
    const original=await parts('workshop'),latest=await parts('workshop-v2')
    if(controller.signal.aborted)return
    const scene={images,instances:[{m:[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],original,latest}],angle:[-.52,.26]}
    host.innerHTML=viewerControls('Citan’s Workshop')
    view=makeViewport(host,scene,false,controller.signal)
    await view.showOriginal()
    if(!controller.signal.aborted)view.finish(1,0,'split')
  }catch(e){
    if(!controller.signal.aborted)host.innerHTML='<p>Unable to load the comparison. <a href="#workshop-v2">View the latest workshop →</a></p>'
  }
}


function viewerControls(name){
  return '<canvas tabindex="0" aria-label="Rotate and zoom '+esc(name)+'"></canvas>'+
      '<div class="modes" hidden><button data-layer="old">Original</button><button data-layer="split">Compare</button><button data-layer="new" class="active">Latest</button></div>'+
      '<input hidden class="divider" type="range" min="0" max="100" value="50" aria-label="Reveal original">'+
      '<div class="frameTools"><span role="status">Opening original…</span><span class="hint">Drag to rotate · Scroll to zoom · Shift + drag to pan</span>'+
      '<div><button aria-label="Zoom out">−</button><button aria-label="Zoom in">+</button><button>Reset</button><button aria-label="Full screen">⛶</button></div></div>'
}
