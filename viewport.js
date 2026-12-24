// Shared camera and depth for original and latest. No animation loop while idle.
function makeViewport(host,scene,landscape,signal){
  const canvas=host.querySelector('canvas'),gl=canvas.getContext('webgl2',{antialias:true,alpha:true})
  if(!gl)throw Error('3D graphics unavailable')
  const program=gl.createProgram()
  function shader(stage,source){
    const s=gl.createShader(stage)
    gl.shaderSource(s,source);gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program,s);gl.deleteShader(s)
  }
  shader(gl.VERTEX_SHADER,'#version 300 es\n'+
    'layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec2 uv;'+
    'uniform mat4 model;uniform vec3 center,scale;uniform vec2 angle,pan;out vec2 v;out vec3 norm;'+
    'void main(){vec2 a=cos(angle),b=sin(angle);mat3 yaw=mat3(a.x,0.,-b.x,0.,1.,0.,b.x,0.,a.x);'+
    'mat3 tilt=mat3(1.,0.,0.,0.,a.y,b.y,0.,-b.y,a.y);vec3 q=tilt*yaw*((model*vec4(p,1.)).xyz-center);'+
    'gl_Position=vec4(q*scale+vec3(pan,0.),1.); v=uv; norm=mat3(model)*n;}')
  shader(gl.FRAGMENT_SHADER,'#version 300 es\n'+
    'precision highp float;uniform sampler2D picture;uniform vec4 tint;uniform float mask;uniform bool lit;'+
    'in vec2 v;in vec3 norm;out vec4 color;void main(){vec4 c=texture(picture,v)*tint;if(c.a<mask)discard;'+
    'if(lit && length(norm)>0.00001){vec3 N=normalize(norm);float key=max(dot(N,normalize(vec3(-.38,.81,.48))),0.);'+
    'c.rgb*=vec3(.69,.73,.8)+key*vec3(.51,.44,.34);}color=vec4(c.rgb,1.);}')
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST)
  const uniform=name=>gl.getUniformLocation(program,name)
  const loc=Object.fromEntries(['model','center','scale','angle','pan','tint','lit','mask'].map(k=>[k,uniform(k)]))
  const textures=[],buffers=[],details=[]
  const {center,extent}=Geometry.bounds(scene.instances)
  const radius=Math.max(...extent,.0001)
  const bar=host.querySelector('.modes'),divider=host.querySelector('.divider'),status=host.querySelector('[role=status]')
  let layer='old',yaw,pitch,zoom,dx,dy,ready=false,closed=false,frame,upgrading=false,timer,used=0
  function reset(){
    yaw=scene.angle?.[0]??(landscape?-.28:0);pitch=scene.angle?.[1]??(landscape ? .85 : .03);zoom=1;dx=dy=0
    requestDraw()
  }
  function upload(source,w,h,existing){
    const tex=existing||gl.createTexture()
    if(!existing)textures.push(tex)
    gl.bindTexture(gl.TEXTURE_2D,tex)
    if(w)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,source)
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.generateMipmap(gl.TEXTURE_2D)
    return tex
  }
  const white=upload(new Uint8Array([255,255,255,255]),1,1),original=[]
  function paint(p,buffer,w,h,load,previewStep){
    if(closed)return
    const factor=previewStep||Math.max(1,Math.ceil(Math.max(w,h)/512))
    const width=Math.ceil(w/factor),height=Math.ceil(h/factor)
    const src=new Uint32Array(buffer,previewStep?12:8),small=previewStep?src:new Uint32Array(width*height)
    if(!previewStep)for(let y=0;y<height;y++)for(let x=0;x<width;x++)small[y*width+x]=src[y*factor*w+x*factor]
    p.texture=upload(new Uint8Array(small.buffer,small.byteOffset,small.byteLength),width,height)
    if(factor>1)details.push({p,w,h,load,size:w*h*4*4/3,small,width,height})
  }
  // Keep full-size textures for the parts closest to the viewer's focus.
  const budget=256*1024*1024
  async function enhance(){
    if(closed||upgrading||!ready||!details.length)return
    upgrading=true
    try{
      const interest=new Map()
      for(const node of scene.instances)for(const p of node.latest||[]){
        if(!p.texture)continue
        const d=p.data
        let score=Infinity
        for(let i=0;i<d.length;i+=8*Math.max(1,Math.floor(d.length/128))){
          const v=Geometry.point(node.m,d[i],d[i+1],d[i+2]).map((n,k)=>(n-center[k])/radius)
          const x=Math.cos(yaw)*v[0]+Math.sin(yaw)*v[2]
          const y=Math.cos(pitch)*v[1]-Math.sin(pitch)*(Math.cos(yaw)*v[2]-Math.sin(yaw)*v[0])
          score=Math.min(score,Math.hypot(x*zoom*1.62+dx,y*zoom*1.62+dy))
        }
        interest.set(p,Math.min(score,interest.get(p)??Infinity))
      }
      const wanted=new Set()
      let bytes=0
      if(zoom>1.08&&layer!=='old')for(const d of details.sort((a,b)=>interest.get(a.p)-interest.get(b.p))){
        if(bytes+d.size<=budget&&interest.get(d.p)<1.8){wanted.add(d);bytes+=d.size}
      }
      for(const d of details)if(d.high&&!wanted.has(d)){
        upload(new Uint8Array(d.small.buffer,d.small.byteOffset,d.small.byteLength),d.width,d.height,d.p.texture);used-=d.size;d.high=false
      }
      for(const d of wanted){
        if(d.high||d.size+used>budget)continue
        if(closed||zoom<=1.08||layer==='old')break
        const data=await d.load()
        if(closed)return
        upload(new Uint8Array(data,8),d.w,d.h,d.p.texture)
        d.high=true;used+=d.size;requestDraw()
      }
    }catch(e){if(!closed)status.textContent='Showing preview detail'}finally{upgrading=false}
  }
  function drawGroup(latest){
    for(const o of scene.instances){
      gl.uniformMatrix4fv(loc.model,false,o.m)
      for(const p of (latest&&o.latest)||o.original){
        if(!p.buffer){
          p.buffer=gl.createBuffer();buffers.push(p.buffer)
          gl.bindBuffer(gl.ARRAY_BUFFER,p.buffer);gl.bufferData(gl.ARRAY_BUFFER,p.data,gl.STATIC_DRAW)
        }else gl.bindBuffer(gl.ARRAY_BUFFER,p.buffer)
        gl.bindTexture(gl.TEXTURE_2D,p.texture||original[p.image]||white)
        if(p.mirror)for(const mode of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,mode,gl.MIRRORED_REPEAT)
        gl.uniform4fv(loc.tint,p.tint);gl.uniform1i(loc.lit,p.lit?1:0);gl.uniform1f(loc.mask,p.mask)
        for(let i=0;i<3;i++)gl.vertexAttribPointer(i,i===2?2:3,gl.FLOAT,false,32,i*12)
        gl.drawArrays(gl.TRIANGLES,0,p.data.length/8)
      }
    }
  }
  for(let i=0;i<3;i++)gl.enableVertexAttribArray(i)
  function draw(){
    frame=null
    if(closed||!ready)return
    const ratio=Math.min(window.devicePixelRatio||1,1.75)
    const w=Math.max(1,Math.floor(canvas.clientWidth*ratio)),h=Math.max(1,Math.floor(canvas.clientHeight*ratio))
    if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h)}
    const fitWidth=Math.max(.00001,Math.hypot(extent[0],extent[2]))
    const size=Math.min(h*1.58/radius,w*1.77/fitWidth)*zoom
    gl.uniform2f(loc.angle,yaw,pitch);gl.uniform2f(loc.pan,dx,dy);gl.uniform3fv(loc.center,center)
    gl.uniform3f(loc.scale,size/w,size/h,-.85/radius)
    gl.disable(gl.SCISSOR_TEST);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    if(layer==='split'){
      const line=Math.round(w*divider.value/100)
      gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,line,h);drawGroup(false)
      gl.scissor(line,0,w-line,h);drawGroup(true)
    }else drawGroup(layer==='new')
  }
  function requestDraw(){
    if(!frame&&!closed)frame=requestAnimationFrame(draw)
  }
  function change(){
    requestDraw()
    clearTimeout(timer);timer=setTimeout(enhance,180)
  }
  function setLayer(key){
    layer=key
    divider.hidden=layer!=='split'
    host.classList.toggle('splitting',layer==='split')
    for(const button of bar.children)button.classList.toggle('active',button.dataset.layer===key)
    change()
  }
  bar.onclick=e=>{if(e.target.dataset.layer)setLayer(e.target.dataset.layer)}
  divider.oninput=()=>{host.style.setProperty('--line-x',divider.value+'%');requestDraw()}
  function zoomBy(amount){zoom=Math.max(.25,Math.min(20,zoom*amount));change()}
  const pointers=new Map()
  const distance=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  }
  canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
  canvas.onpointermove=e=>{
    const last=pointers.get(e.pointerId)
    if(!last)return
    const old=pointers.size===2?distance():0,x=e.clientX-last.x,y=e.clientY-last.y
    last.x=e.clientX;last.y=e.clientY
    if(old)zoomBy(distance()/old)
    if(e.shiftKey||e.buttons===2||old){
      dx+=2*x/canvas.clientWidth;dy-=2*y/canvas.clientHeight
    }else{yaw+=x*.011;pitch=Math.max(-1.56,Math.min(1.56,pitch+y*.009))}
    change()
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onwheel=e=>{e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0012))}
  canvas.onkeydown=e=>{
    if(e.key==='+'||e.key==='-')return zoomBy(e.key==='+'?1.2:1/1.2)
    if(!e.key.startsWith('Arrow'))return
    e.preventDefault();yaw+=.15*((e.key==='ArrowRight')-(e.key==='ArrowLeft'));pitch+=.1*((e.key==='ArrowDown')-(e.key==='ArrowUp'));change()
  }
  const [minus,plus,home,full]=host.querySelectorAll('.frameTools button')
  minus.onclick=()=>zoomBy(1/1.35);plus.onclick=()=>zoomBy(1.35);home.onclick=()=>{reset();change()}
  full.onclick=()=>document.fullscreenElement?document.exitFullscreen():host.requestFullscreen()
  const resize=new ResizeObserver(requestDraw)
  resize.observe(canvas)
  reset()
  return {paint,
    async showOriginal(){
      for(const blob of scene.images){
        signal.throwIfAborted()
        const bitmap=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'})
        if(!closed)original.push(upload(bitmap))
        bitmap.close()
      }
      ready=true;status.textContent='Original · Loading latest…';requestDraw()
    },
    finish(changed,missed,mode='new'){
      bar.hidden=!changed
      status.textContent=changed?(missed?'Partial update':landscape?'Diorama':''):(missed?'Original · Upgrade unavailable':'Original')
      setLayer(changed?mode:'old')
    },
    close(){
      closed=true;resize.disconnect();clearTimeout(timer);cancelAnimationFrame(frame)
      buffers.forEach(b=>gl.deleteBuffer(b));textures.forEach(t=>gl.deleteTexture(t));gl.deleteProgram(program)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  }
}
