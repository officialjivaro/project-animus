// Rigid scene reader. Retain the catalogue's hierarchy, instance placement and material assignments.
const Geometry=(()=>{
const text=new TextDecoder()
function matrix(n={}){
  if(n.matrix)return n.matrix
  const [x,y,z,w]=n.rotation||[0,0,0,1], [a,b,c]=n.scale||[1,1,1]
  return [(1-2*y*y-2*z*z)*a,2*(x*y+z*w)*a,2*(x*z-y*w)*a,0,
    2*(x*y-z*w)*b,(1-2*x*x-2*z*z)*b,2*(y*z+x*w)*b,0,
    2*(x*z+y*w)*c,2*(y*z-x*w)*c,(1-2*x*x-2*y*y)*c,0,...(n.translation||[0,0,0]),1]
}
function multiply(a,b){
  return b.map((_,i)=>{const r=i%4,k=i-r;return a[r]*b[k]+a[4+r]*b[k+1]+a[8+r]*b[k+2]+a[12+r]*b[k+3]})
}
function point(m,x,y,z){
  return [0,1,2].map(i=>m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12])
}
function parse(buffer){
  const view=new DataView(buffer)
  if(view.getUint32(0,true)!==0x46546c67)throw Error('Invalid scene')
  const end=20+view.getUint32(12,true)
  const g=JSON.parse(text.decode(new Uint8Array(buffer,20,end-20)))
  const base=end+8
  function accessor(i){
    if(i===undefined)return null
    const a=g.accessors[i],v=g.bufferViews[a.bufferView]
    const Type={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
    const width={VEC3:3,VEC2:2,VEC4:4,SCALAR:1}[a.type]
    if(!Type||!width||a.sparse||v.byteStride&&v.byteStride!==width*Type.BYTES_PER_ELEMENT)throw Error('Unsupported mesh layout')
    return new Type(buffer,base+(v.byteOffset||0)+(a.byteOffset||0),a.count*width)
  }
  const images=(g.images||[]).map(im=>{
    const v=g.bufferViews[im.bufferView]
    return new Blob([new Uint8Array(buffer,base+(v.byteOffset||0),v.byteLength)],{type:im.mimeType})
  })
  const meshes=g.meshes.map(m=>m.primitives.filter(p=>(p.mode??4)===4).map(p=>{
    const info=g.materials?.[p.material],mat=info?.pbrMetallicRoughness
    const image=g.textures?.[mat?.baseColorTexture?.index]?.source
    const pos=accessor(p.attributes.POSITION),uv=accessor(p.attributes.TEXCOORD_0),normal=accessor(p.attributes.NORMAL)
    const idx=accessor(p.indices)
    const count=idx?.length??pos.length/3, data=new Float32Array(count*8)
    for(let i=0;i<count;i++){
      const j=idx?idx[i]:i
      for(let k=0;k<3;k++){
        data[8*i+k]=pos[j*3+k]
        if(normal)data[8*i+k+3]=normal[j*3+k]
      }
      if(uv){data[8*i+6]=uv[2*j];data[8*i+7]=uv[2*j+1]}
    }
    return {data,image,tint:mat?.baseColorFactor||[1,1,1,1],mask:info?.alphaMode==='MASK'?info.alphaCutoff??.5:.01}
  }))
  const instances=[]
  const owners=new Map()
  for(const node of g.nodes){
    const id=node.extras?.xenogears?.model_sha256?.slice(0,16)
    if(id)for(const i of node.children||[])if(g.nodes[i].mesh!==undefined)owners.set(g.nodes[i].mesh,id)
  }
  function walk(i,parent,hash,member,hidden,depth){
    if(depth>256)throw Error('Invalid hierarchy')
    const n=g.nodes[i],m=multiply(parent,matrix(n)),meta=n.extras?.xenogears||{}
    hash=meta.model_sha256?.slice(0,16)||hash
    member=meta.model_member_index??member
    hidden=hidden||meta.initially_hidden===true
    if(n.mesh!==undefined&&hash)owners.set(n.mesh,hash)
    if(n.mesh!==undefined){
      const name=g.meshes[n.mesh].name||n.name
      const part=meta.source_model_part_index??Number(name?.match(/part_(\d+)/)?.[1]??n.mesh)
      instances.push({mesh:n.mesh,part,hash,member,m,hidden,original:meshes[n.mesh]})
    }
    for(const child of n.children||[])walk(child,m,hash,member,hidden,depth+1)
  }
  for(const id of g.scenes[g.scene||0].nodes)walk(id,matrix(),null,null,false,0)
  for(const o of instances)if(!o.hash)o.hash=owners.get(o.mesh)
  const visible=instances.filter(o=>!o.hidden)
  return {instances:visible.length?visible:instances,images}
}
function bounds(objects){
  let low=[Infinity,Infinity,Infinity],high=low.map(n=>-n)
  for(const o of objects)for(const {data} of o.original){
    for(let j=0;j<data.length;j+=8){
      const v=point(o.m,data[j],data[j+1],data[j+2])
      for(let k=0;k<3;k++){low[k]=Math.min(low[k],v[k]);high[k]=Math.max(high[k],v[k])}
    }
  }
  if(!low.every(Number.isFinite))throw Error('Empty model')
  return {center:low.map((v,i)=>(high[i]+v)/2),extent:low.map((v,i)=>high[i]-v)}
}
function position(v,i,out,j){
  for(let k=0;k<6;k++)out[j+k]=v[i+k]*(k%3===0?1:-1)/(k<3?4096:1)
}
function custom(buffer,width,height){
  const view=new DataView(buffer)
  if(text.decode(new Uint8Array(buffer,0,8))!=='XGCUST01'||view.getUint32(8,true)*32+12!==buffer.byteLength)throw Error('Invalid replacement')
  const data=new Float32Array(buffer,12)
  for(let j=0;j<data.length;j+=8){
    position(data,j,data,j)
    data[j+6]/=width
    data[j+7]/=height
  }
  return {data,tint:[1,1,1,1],mask:.12,lit:true}
}
// An automatic refinement carries corner weights rather than a new texture.
// Match each original triangle by its three local positions to retain its exact UVs.
function indexPack(buffer){
  const view=new DataView(buffer),u=i=>view.getUint32(i,true),rows=[]
  if(text.decode(new Uint8Array(buffer,0,8))!=='XGAREA01')throw Error('Invalid mesh pack')
  let offset=16
  for(let i=0;i<u(12);i++){
    const v=u(offset),m=u(offset+4),d=u(offset+8)
    offset+=12
    if(offset+v+m+d>buffer.byteLength)throw Error('Truncated mesh pack')
    rows.push({buffer,at:offset,v,m,d})
    offset+=v+m+d
  }
  return rows
}
const key=(x,y,z)=>Math.round(x)+','+Math.round(y)+','+Math.round(z)
const signature=keys=>[...keys].sort().join('|')
function refine(original,row){
  if(!row||row.d<12)return null
  const {buffer,at,v,m,d}=row
  const view=new DataView(buffer),u=i=>view.getUint32(i,true)
  const stream=at+v+m
  if(text.decode(new Uint8Array(buffer,stream,8))!=='XGDETL01')return null
  const tokens=text.decode(new Uint8Array(buffer,at+v,m)).trim().split(/\s+/)
  const faces=new Map()
  let off=stream+12
  for(let r=0;r<u(stream+8);r++){
    const fi=u(off),count=u(off+8),idx=4+fi*24
    off+=20
    if(off+count*40>stream+d||!count||count%3)break
    const corners=[]
    for(let j=0;j<Number(tokens[idx+8]);j++){
      const p=at+8*Number(tokens[idx+j])
      corners.push(key(view.getInt16(p,true),view.getInt16(p+2,true),view.getInt16(p+4,true)))
    }
    const weights=new Float32Array(buffer.slice(off,off+count*40))
    const active=corners.map(()=>false)
    for(let a=6;a<weights.length;a+=10)for(let k=0;k<active.length;k++)if(Math.abs(weights[a+k])>.00001)active[k]=true
    const tri=corners.filter((_,i)=>active[i])
    if(tri.length===3)faces.set(signature(tri),{weights,corners})
    off+=count*40
  }
  let changed=false
  const result=original.map(primitive=>{
    const {data}=primitive,blocks=[]
    let size=0
    for(let i=0;i<data.length;i+=24){
      const keys=[i,i+8,i+16].map(j=>key(data[j]*4096,-data[j+1]*4096,-data[j+2]*4096))
      const hit=faces.get(signature(keys))
      if(!hit){blocks.push(data.subarray(i,i+24));size+=24;continue}
      const {weights,corners}=hit, order=keys.map(s=>corners.indexOf(s))
      const out=new Float32Array(weights.length/10*8)
      for(let a=0,b=0;a<weights.length;a+=10,b+=8){
        position(weights,a,out,b)
        for(let k=0;k<3;k++){
          const w=weights[a+6+order[k]]
          out[b+6]+=w*data[i+8*k+6];out[b+7]+=w*data[i+8*k+7]
        }
      }
      blocks.push(out);size+=out.length;changed=true
    }
    const merged=new Float32Array(size)
    let pos=0
    for(const b of blocks){merged.set(b,pos);pos+=b.length}
    return {...primitive,data:merged,lit:true}
  })
  return changed?result:null
}
return {parse,bounds,point,custom,indexPack,refine}
})()
if(typeof module!=='undefined')module.exports=Geometry
