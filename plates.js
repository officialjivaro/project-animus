// Public comparisons use paired views of the same camera, never source archives.
const platePath=(id,key)=>'views/'+id.replaceAll(':','-')+'/'+key+'.webp'
const artURL=(id,key)=>mediaURL(platePath(id,key))
const hasPreview=id=>Object.hasOwn(plates,id)
function tile(id,title,subtitle){
  const r=plates[id]
  return `<a class="studyCard ${r[1]?'paint':'clay'}" href="${sceneHref(id)}">
    <div class="art"><img src="${artURL(id,'cover')}" alt="" loading="lazy" decoding="async"><b>${r[4]?'Detail':r[1]?'Colour':r[2]*2<r[3]?'Parts':'Shape'}</b></div>
    <div><small>${esc(subtitle)}</small><h3>${esc(title)}</h3><i>↗</i></div></a>`
}
function showPlates(id,name,home){
  const host=$('#viewport'),data=plates[id]
  if(!data){
    host.innerHTML=`<div class="connect"><h2>Awaiting a preview</h2><p>There’s no public view of ${esc(name)} yet.</p>
    <a class="primary" href="#${home}">Browse ${esc(labels[home])} →</a></div>`
    return
  }
  const [steps,coloured,shaped,total]=data
  const verbs=coloured?'Latest':'Latest shape'
  const note=data[4]==='detail'?'Close-up of rebuilt details. The rest of the scene is outside this view.':id==='field:15'?'Mountain Path shown without the surrounding sky and distant hills.':
    coloured+shaped<total?'Work in progress. Only the rebuilt parts are shown.':!coloured?'A study of the new geometry, without paint.':''
  host.classList.add('turntable')
  host.innerHTML=`
    <div class="modes" role="group" aria-label="Version">
      <button data-mode="old">Original shape</button><button data-mode="split">Compare</button><button data-mode="new" class="active">${verbs}</button>
    </div>
    <div class="orbit" tabindex="0" aria-label="Rotate ${esc(name)} with the arrow keys. Use plus and minus to zoom.">
      <div class="frame" id="after"><img draggable="false" alt="${esc(name)} · ${verbs}"></div>
      <div class="frame" id="before" hidden><img draggable="false" alt="${esc(name)} · Original shape"></div>
    </div>
    <button id="retryView" hidden>Image unavailable · Retry</button>
    <button class="handle" aria-label="Move comparison line" hidden>↔</button>
    <div class="frameTools">
      <div><button aria-label="Previous angle" id="prev">‹</button><output></output><button aria-label="Next angle" id="next">›</button></div>
      <span class="hint">Drag to turn · Scroll to zoom · Shift + drag to move</span>
      <div><button aria-label="Zoom out" id="smaller">−</button><button aria-label="Zoom in" id="bigger">+</button><button id="refit">Reset</button><button id="expand" aria-label="Full screen">⛶</button></div>
    </div>`
  if(note)host.insertAdjacentHTML('afterend','<p class="caption">'+esc(note)+'</p>')
  const orbit=host.querySelector('.orbit'),line=host.querySelector('.handle')
  const before=host.querySelector('#before'),after=host.querySelector('#after')
  const old=before.querySelector('img'),current=after.querySelector('img')
  const output=host.querySelector('output'),buttons=host.querySelectorAll('[data-mode]')
  let angle=0,zoom=1,x=0,y=0,mode='new',pct=50,waiting,closed=false
  const held=new Map()
  const retry=host.querySelector('#retryView')
  const failed=new Set()
  for(const image of [old,current]){
    image.onload=()=>{failed.delete(image);retry.hidden=!failed.size}
    image.onerror=()=>{failed.add(image);retry.hidden=false}
  }
  retry.onclick=()=>{retry.hidden=true;draw(angle)}
  function transform(){
    const limit=(zoom-1)*.5
    x=Math.min(limit*orbit.clientWidth,Math.max(-limit*orbit.clientWidth,x))
    y=Math.min(limit*orbit.clientHeight,Math.max(-limit*orbit.clientHeight,y))
    for(const image of [current,old])image.style.transform='translate('+x+'px,'+y+'px) scale('+zoom+')'
  }
  function divider(value){
    pct=Math.min(98,Math.max(2,value))
    line.style.left=pct+'%'
    after.style.clipPath=mode==='split'?'inset(0 0 0 '+pct+'%)':''
    before.style.clipPath=mode==='split'?'inset(0 '+(100-pct)+'% 0 0)':''
  }
  function draw(next){
    angle=(next%steps+steps)%steps
    if(mode!=='old')current.src=artURL(id,'a'+angle)
    if(mode!=='new')old.src=artURL(id,'b'+angle)
    output.textContent=(angle+1)+' / '+steps
    clearTimeout(waiting)
    waiting=setTimeout(()=>{
      if(closed||navigator.connection?.saveData)return
      for(const dir of [-1,1]){
        for(const layer of mode==='split'?['a','b']:[mode==='old'?'b':'a']){
          const img=new Image()
          img.fetchPriority='low'
          img.src=artURL(id,layer+((angle+steps+dir)%steps))
        }
      }
    },240)
  }
  function change(view){
    mode=view
    for(const b of buttons){b.classList.toggle('active',b.dataset.mode===mode);b.setAttribute('aria-pressed',String(b.dataset.mode===mode))}
    failed.clear();retry.hidden=true
    line.hidden=mode!=='split';before.hidden=mode==='new';after.hidden=mode==='old'
    divider(pct);draw(angle)
  }
  for(const b of buttons)b.onclick=()=>change(b.dataset.mode)
  function scale(by){zoom=Math.max(1,Math.min(5,zoom*by));transform()}
  function reset(){x=y=0;zoom=1;divider(50);transform();draw(0)}
  const button=(name,handler)=>host.querySelector('#'+name).onclick=handler
  button('prev',()=>draw(angle-1));button('next',()=>draw(angle+1))
  button('smaller',()=>scale(.75));button('bigger',()=>scale(4/3));button('refit',reset)
  if(host.requestFullscreen)button('expand',()=>document.fullscreenElement?document.exitFullscreen():host.requestFullscreen())
  else host.querySelector('#expand').hidden=true
  orbit.onkeydown=e=>{
    if(e.key==='ArrowLeft')draw(angle-1)
    else if(e.key==='ArrowRight')draw(angle+1)
    else if(['+','=','-'].includes(e.key))scale(e.key==='-'?.75:4/3)
    else if(e.key==='Home')reset()
    else return
    e.preventDefault()
  }
  orbit.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0014))}
  const slide=e=>{const r=host.getBoundingClientRect();divider((e.clientX-r.left)/r.width*100)}
  line.onpointerdown=e=>{line.setPointerCapture(e.pointerId);slide(e)}
  line.onpointermove=e=>{if(line.hasPointerCapture(e.pointerId))slide(e)}
  line.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.preventDefault();divider(pct+(e.key==='ArrowLeft'?-5:5))}}
  const distance=()=>{const [a,b]=held.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  orbit.onpointerdown=e=>{
    orbit.setPointerCapture(e.pointerId)
    held.set(e.pointerId,{x:e.clientX,y:e.clientY,drag:0})
  }
  orbit.onlostpointercapture=e=>held.delete(e.pointerId)
  orbit.oncontextmenu=e=>e.preventDefault()
  orbit.onpointermove=e=>{
    const p=held.get(e.pointerId)
    if(!p)return
    const dist=held.size===2?distance():0,dx=e.clientX-p.x,dy=e.clientY-p.y
    p.x=e.clientX;p.y=e.clientY
    if(dist&&distance())scale(distance()/dist)
    if(dist||e.shiftKey||e.buttons===2||zoom>1&&e.pointerType==='touch'){
      x+=dx;y+=dy;transform()
    }else{
      const unit=Math.max(14,Math.min(85,orbit.clientWidth*.68/steps))
      p.drag+=dx
      const delta=Math.trunc(p.drag/unit)
      if(delta){p.drag-=delta*unit;draw(angle+delta)}
    }
  }
  unloadScene=()=>{closed=true;clearTimeout(waiting);held.clear()}
  change('new')
}
