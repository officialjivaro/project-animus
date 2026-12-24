// The recovery GLB contains a single non-indexed triangle mesh in Y-up metres.
const canvas = document.querySelector('#model')
const loadButton = document.querySelector('#load')
function mountTower(binary,ironURL) {
  const bytes = Uint8Array.from(binary, ch => ch.charCodeAt(0))
  const header = new DataView(bytes.buffer)
  const end = 20 + header.getUint32(12,true)
  const gltf = JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)))

  const attributes=gltf.meshes[0].primitives[0].attributes
  const coords=Object.values(attributes).map(i=>{
    const view=gltf.bufferViews[gltf.accessors[i].bufferView]
    return new Float32Array(bytes.buffer,end+8+view.byteOffset,view.byteLength/4)
  })
  const data=new Float32Array(coords[0].length/3*8)
  for(let i=0;i<data.length/8;i++){
    data.set(coords[0].subarray(3*i,3*i+3),8*i)
    data.set(coords[1].subarray(3*i,3*i+3),8*i+3)
    data.set(coords[2].subarray(2*i,2*i+2),8*i+6)
  }
  installStudy('tower',[[data,ironURL]])
}
let active='tower'
const studies={}
let viewing=false
const frames={tower:[.65,.22,22],sunny:[.5,.18,5.6],trail:[-.32,.85,23],workshop:[-.52,.28,10.7],'workshop-v2':[-.52,.28,10.7],outbuilding:[.55,.25,5]}
function installStudy(id,parts){
  studies[id]=parts
  if(viewing && active===id) display(id)
}
let dispose=()=>{}
function display(id){
  dispose()
  loadButton.hidden=false
  let current=true
  const buffers=[],textures=[]
  const [azimuth,elevation,span]=frames[id]
  const gl = canvas.getContext('webgl',{alpha:true, antialias:true})
  if (!gl) {
    loadButton.textContent = 'WebGL unavailable · Retry'
    return
  }
  const program = gl.createProgram()
  function shader(kind,source) {
    const stage = gl.createShader(kind)
    gl.shaderSource(stage,source)
    gl.compileShader(stage)
    if (!gl.getShaderParameter(stage,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(stage))
    gl.attachShader(program,stage)
    gl.deleteShader(stage)
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 position, normal;
    attribute vec2 uv;
    uniform vec2 angle, scale;
    varying vec3 n;
    varying vec2 tex;
    void main(){
      vec2 a=cos(angle), b=sin(angle);
      mat3 turn=mat3(a.x,0.,-b.x, 0.,1.,0., b.x,0.,a.x);
      mat3 tilt=mat3(1.,0.,0., 0.,a.y,b.y, 0.,-b.y,a.y);
      vec3 p=tilt*turn*position;
      gl_Position=vec4(p.xy*scale,-p.z/16.,1.);
      n=tilt*turn*normal;
      tex=uv;
    }`)
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying vec3 n;
    varying vec2 tex;
    uniform sampler2D iron;
    void main(){
      vec3 v=normalize(n);
      float light=max(0.,dot(v,normalize(vec3(-.6,.7,.45))));
      vec3 tint=texture2D(iron,tex).rgb;
      vec3 rim=vec3(.46,.75,.72)*pow(1.-abs(v.z),3.);
      gl_FragColor=vec4(tint*(vec3(.54,.58,.61)+light*vec3(1.1,.94,.7))+rim,1.);
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)

  let resize
  dispose=()=>{
    current=false
    resize?.disconnect()
    buffers.forEach(b=>gl.deleteBuffer(b))
    textures.forEach(t=>gl.deleteTexture(t))
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.deleteProgram(program)
    canvas.onpointerdown=canvas.onpointermove=canvas.onwheel=canvas.onkeydown=null
  }
  const parts=studies[id].map(([raw,url,mirror])=>{
    const data=typeof raw==='string'?Uint8Array.from(atob(raw),ch=>ch.charCodeAt(0)):raw
    const buffer=gl.createBuffer()
    buffers.push(buffer)
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
    const texture=gl.createTexture()
    textures.push(texture)
    const image=new Image()
    image.src=mediaURL(url)
    return {image,texture,buffer,mirror,count:data.byteLength/32}
  })
  const locations=['position','normal','uv'].map(name=>gl.getAttribLocation(program,name))
  locations.forEach(location=>gl.enableVertexAttribArray(location))
  const angle=gl.getUniformLocation(program,'angle')
  const scale=gl.getUniformLocation(program,'scale')
  let yaw=azimuth,pitch=elevation,zoom=1
  function draw(){
    const density=Math.min(devicePixelRatio,2)
    const w=Math.round(canvas.clientWidth*density)
    const h=Math.round(canvas.clientHeight*density)
    if(canvas.width!==w || canvas.height!==h){
      canvas.width=w
      canvas.height=h
      gl.viewport(0,0,w,h)
    }
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const size=(id==="trail"?Math.min(w,h*1.4):Math.min(h,w*1.15))*zoom/span*(id==="tower"?1.9:1.62)
    gl.uniform2f(angle,yaw,pitch)
    gl.uniform2f(scale,size/w,size/h)
    for(const part of parts){
      gl.bindBuffer(gl.ARRAY_BUFFER,part.buffer)
      gl.bindTexture(gl.TEXTURE_2D,part.texture)
      locations.forEach((location,i)=>gl.vertexAttribPointer(location,i===2?2:3,gl.FLOAT,false,32,i*12))
      gl.drawArrays(gl.TRIANGLES,0,part.count)
    }
  }

  Promise.all(parts.map(part=>part.image.decode())).then(()=>{
    if(!current)return
    for(const part of parts){
      gl.bindTexture(gl.TEXTURE_2D,part.texture)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,part.image)
      if(part.mirror)for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]){
        gl.texParameteri(gl.TEXTURE_2D,axis,gl.MIRRORED_REPEAT)
      }
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    loadButton.hidden=true
    resize=new ResizeObserver(draw)
    resize.observe(canvas)
    draw()
  }).catch(()=>{if(current)loadButton.textContent='Texture failed · Retry'})
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove=e=>{
    if(canvas.hasPointerCapture(e.pointerId)){
      yaw+=e.movementX*.012
      pitch=Math.max(-1.55,Math.min(1.55,pitch+e.movementY*.01))
      draw()
    }
  }
  function magnify(factor){
    zoom=Math.max(.55,Math.min(4,zoom*factor))
    draw()
  }
  canvas.onwheel=e=>{
    e.preventDefault()
    magnify(Math.exp(-e.deltaY*.001))
  }
  canvas.onkeydown=e=>{
    if(e.key==='+' || e.key==='-') return magnify(e.key==='+'?1.1:.9)
    if(!e.key.startsWith('Arrow')) return
    e.preventDefault()
    yaw+=.15*((e.key==='ArrowRight')-(e.key==='ArrowLeft'))
    pitch+=.1*((e.key==='ArrowDown')-(e.key==='ArrowUp'))
    draw()
  }
  document.querySelector('#reset').onclick=()=>{
    yaw=azimuth
    pitch=elevation
    zoom=1
    draw()
  }
}

function openStudy(id){
  active=id
  viewing=true
  loadStudy()
}
function closeStudy(){
  if(!viewing)return
  viewing=false
  dispose()
  dispose=()=>{}
  document.querySelector('#reset').onclick=null
}
function loadStudy(){
  loadButton.hidden=false
  loadButton.textContent='Loading study…'
  if(studies[active]) return display(active)
  if(typeof embeddedStudies!=='undefined') return embeddedStudies[active]()
  const script=document.createElement('script')
  script.src=active+'.js?v=5'
  script.onerror=()=>loadButton.textContent='Retry study'
  document.body.append(script)
}
loadButton.onclick=loadStudy


// Same pixel pitch and mirrored addressing as the original comparison.
function loadTile(id,path,repeat){
  const image=new Image()
  image.onload=()=>{
    const board=document.querySelector(id)
    board.width=1212
    board.height=1088
    const ctx=board.getContext('2d')
    for(let y=0;y<repeat;y++) for(let x=0;x<repeat;x++){
      ctx.save()
      ctx.translate((x+x%2)*image.width,(y+y%2)*image.height)
      ctx.scale(x%2?-1:1,y%2?-1:1)
      ctx.drawImage(image,0,0)
      ctx.restore()
    }
  }
  image.src=path
}
const slider=document.querySelector('#sand input')
slider.oninput=()=>document.querySelector('#sand').style.setProperty('--split',slider.value+'%')
slider.oninput()

function openComparison(){
  if(document.querySelector('#old').width===1212)return
  loadTile('#old',typeof embeddedSand==='undefined'?'receiver.png':embeddedSand.old,4)
  loadTile('#fresh',typeof embeddedSand==='undefined'?'continuous.png':embeddedSand.fresh,1)
}
