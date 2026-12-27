import fs from 'node:fs'

// 从同一组三角形导出 glTF 2.0。原图的向下方向对应 +Z，向上高度对应 +Y。
function normal(a,b,c) {
  const u = b.map((v,i)=>v-a[i]), v = c.map((s,i)=>s-a[i])
  const n = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  const len = Math.hypot(...n)
  if (!len) throw Error('退化面 ' + JSON.stringify([a,b,c]))
  return n.map(x=>x/len)
}
const rgb = hex => [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16))
export function saveModel(groups) {
  const doc = {
    asset:{version:'2.0',generator:'江航校园 · 示意模型',extras:{scale:'按总图比例建模，高度与尺寸为估计值'}},
    scene:0, scenes:[{nodes:[]}], nodes:[], meshes:[], accessors:[], bufferViews:[], buffers:[],
    materials:[{name:'校园配色',pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:0.86},doubleSided:true}]
  }
  let size = 0
  const bins = []
  function add(data,type,count,extra={}) {
    const bytes = Buffer.from(data.buffer)
    const bufferView = bins.length
    doc.bufferViews.push({buffer:0,byteOffset:size,byteLength:bytes.length,target:34962})
    bins.push(bytes)
    size += bytes.length
    const isByte = data instanceof Uint8Array
    return doc.accessors.push({bufferView,count,type,componentType:isByte?5121:5126,...extra})-1
  }
  for (const [name,tris] of groups) {
    if (!tris.length) continue
    const count = tris.length*3
    const pos = new Float32Array(count*3), normals = new Float32Array(count*3), colors = new Uint8Array(count*4)
    const min = [Infinity,Infinity,Infinity], max = min.map(v=>-v)
    let i=0
    for (const [a,b,c,color] of tris) {
      const [nx,ny,nz] = normal(a,b,c)
      const rgba = [...rgb(color).map(u=>Math.round(255*(u/255)**2.2)),255]
      for (const [x,y,h] of [a,c,b]) {
        pos.set([(x-840)*.5,h*.5,(y-1500)*.5],3*i)
        normals.set([nx,nz,ny],3*i)
        colors.set(rgba,4*i)
        for (let k=0;k<3;k++) {
          min[k] = Math.min(min[k],pos[i*3+k])
          max[k] = Math.max(max[k],pos[i*3+k])
        }
        i++
      }
    }
    const attributes = {
      POSITION:add(pos,'VEC3',count,{min,max}),NORMAL:add(normals,'VEC3',count),
      COLOR_0:add(colors,'VEC4',count,{normalized:true})
    }
    doc.scenes[0].nodes.push(doc.nodes.length)
    doc.nodes.push({name,mesh:doc.meshes.length})
    doc.meshes.push({name,primitives:[{attributes,material:0}]})
  }
  doc.buffers.push({byteLength:size})
  const json = Buffer.from(JSON.stringify(doc))
  const pad = Buffer.alloc((4-json.length%4)%4,32)
  const total = 28+json.length+pad.length+size
  const words = (...values)=>Buffer.from(new Uint32Array(values).buffer)
  fs.writeFileSync('src/assets/models/jxh-campus.glb', Buffer.concat([
    words(0x46546c67,2,total,json.length+pad.length,0x4e4f534a),json,pad,words(size,0x004e4942),...bins
  ]))
  return total
}

// 正交相机和光源各绘制一个深度缓冲区，保留实际遮挡、投影和檐口。
function raster(points,w,h,depth,paint) {
  const [[x,y,z],[bx,by,bz],[cx,cy,cz]] = points
  const u=bx-x, v=by-y, s=cx-x, t=cy-y, det=u*t-v*s
  if (Math.abs(det)<1e-7) return
  const left=Math.max(0,Math.ceil(Math.min(x,bx,cx))),right=Math.min(w-1,Math.max(x,bx,cx))
  const top=Math.max(0,Math.ceil(Math.min(y,by,cy))),bottom=Math.min(h-1,Math.max(y,by,cy))
  for(let j=top;j<=bottom;j++) for(let i=left;i<=right;i++) {
    const a=((i-x)*t-(j-y)*s)/det, b=((j-y)*u-(i-x)*v)/det
    if(a<-.000001||b<-.000001||a+b>1.000001) continue
    const d=z+(bz-z)*a+(cz-z)*b, pixel=j*w+i
    if(d<depth[pixel]-.0001) continue
    depth[pixel]=d
    if(paint) paint(pixel,a,b)
  }
}
export async function render(groups,sharp) {
  const tris = Array.from(groups.values()).flat()
  const scale=2.3, sw=3600, sh=6300
  const shadow=new Float32Array(sw*sh).fill(-100)
  const light=([x,y,z])=>[(x+.62*z+40)*2,(y+.39*z+40)*2,z]
  for (const [a,b,c] of tris) raster([light(a),light(b),light(c)],sw,sh,shadow)
  const sin=Math.sin(.09),cos=Math.cos(.09)
  const project=([x,y,z])=>[(x*cos-y*sin)*scale,((x*sin+y*cos)*.676-.737*z)*scale,z+(x*sin+y*cos)*1.09]
  let l=Infinity,r=-Infinity,t=Infinity,bottom=-Infinity
  for(const face of tris) for(let i=0;i<3;i++) {
    const [x,y]=project(face[i])
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);bottom=Math.max(bottom,y)
  }
  const margin=104,w=Math.ceil(r-l)+2*margin,h=Math.ceil(bottom-t)+2*margin
  const depth=new Float32Array(w*h).fill(-Infinity)
  const pixels=Buffer.alloc(w*h*3,Buffer.from([250,241,214]))
  for(const [a,b,c,color] of tris) {
    const points=[a,b,c].map(project).map(([x,y,z])=>[x-l+margin,y-t+margin,z])
    const [nx,ny,nz]=normal(a,b,c)
    const tone=.73+.27*nz-.175*nx-.07*ny
    const [red,green,blue]=rgb(color)
    const [[x,y,z],[u,v,q],[s,m,n]]=[a,b,c].map(light)
    raster(points,w,h,depth,(i,f,g)=>{
      const px=Math.round(x+(u-x)*f+(s-x)*g), py=Math.round(y+(v-y)*f+(m-y)*g)
      const height=z+(q-z)*f+(n-z)*g
      let shade=0
      for(const d of [-sw-1,sw-1,1-sw,1+sw]) if(shadow[py*sw+px+d]>height+2) shade++
      const k=tone*(1-shade*.053)
      pixels[3*i]=Math.min(255,red*k)
      pixels[3*i+1]=Math.min(255,green*k+shade*1.6)
      pixels[3*i+2]=Math.min(255,blue*k+shade*3.1)
    })
  }
  const preview=sharp(pixels,{raw:{width:w,height:h,channels:3}})
  await preview.clone().resize(2900).png().toFile('src/assets/models/江航校园鸟瞰图.png')
  // 标签和模型使用完全相同的投影，保留一份无标注高清图。
  const labels = [
    ['教职工宿舍',231,158,48],['无人机跑道',489,279,2],
    ['学生宿舍 1–7 栋',345,603,57],['蓝天体育场',820,454,3],
    ['第一食堂',605,602,39],['蓝天剧院',834,697,47],
    ['国际生宿舍',1325,612,57],['射击馆',1503,865,39],
    ['航空制造学院',361,860,48],['航空维修学院',409,1090,48],
    ['公共教学楼',532,1255,57],['飞机展示区',883,1062,15],
    ['正大门',431,1550,40],['图书馆',835,1468,74],
    ['学生事务中心',1000,1662,40],['学生宿舍 12–14 栋',1179,1750,56],
    ['理实教学中心',759,1830,37],['行政办公楼',619,2087,50],
    ['多功能厅',916,2083,30],['学生宿舍 8–11 栋',755,2352,53],
    ['第二食堂',705,2480,39],['学术交流中心',1263,2457,45],
    ['红星体育馆',793,2712,48],['红星体育场',977,2727,3]
  ]
  const tags = labels.map(([name,x,y,z])=>{
    const [u,v]=project([x,y,z])
    const green=name.includes('宿舍')
    const width = 32+Array.from(name).reduce((s,ch)=>s+(ch.charCodeAt(0)>255?30:15),0)
    return `<g transform="translate(${(u-l+margin)*1600/w} ${(v-t+margin)*1600/w})">
      <rect x="${-width/2}" y="-21" width="${width}" height="48" rx="12" fill="#443821" opacity=".18"/>
      <rect x="${-width/2}" y="-24" width="${width}" height="48" rx="12" fill="${green?'#285648':'#fff9e6'}" stroke="${green?'#fff9e6':'#775e46'}" stroke-width="2.5"/>
      <text text-anchor="middle" y="10" fill="${green?'#fff9e6':'#263f34'}" font-family="Microsoft YaHei" font-size="29" font-weight="bold">${name}</text></g>`
  })
  const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2400" height="${Math.round(h*2400/w)}" viewBox="0 0 1600 ${h*1600/w}">${tags.join('')}</svg>`)
  const guide = await preview.clone().resize(2400).composite([{input:svg}]).png().toBuffer()
  fs.writeFileSync('src/assets/models/江航校园导览图.png',guide)
  return sharp(guide).resize(1200).webp({quality:80,effort:5}).toFile('src/assets/images/campus-map-3d.webp')
}
