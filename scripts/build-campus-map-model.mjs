// 运行 node scripts/build-campus-map-model.mjs。平面坐标按 1662 × 3062 校园图描绘，第三轴为示意高度。
// 模型不使用原图贴图。建筑分组、地面设施与绿化共用同一套网格，预览由网格正交投影生成。

import { createRequire } from 'node:module'
import { saveModel, render } from './campus-output.mjs'

const require = createRequire(import.meta.url)
const sharp = require(require.resolve('sharp', { paths: [require.resolve('@tarojs/webpack5-runner')] }))
const groups = new Map()
let current
function group(name) {
  if (!groups.has(name)) groups.set(name, [])
  current = groups.get(name)
}
const rad = Math.PI / 180
const turn = (x, y, angle = -12) => {
  const c = Math.cos(angle * rad)
  const s = Math.sin(angle * rad)
  return ([u, v]) => [x + u * c - v * s, y + u * s + v * c]
}
const rect = (x, y, w, d, a) => [[-1,-1],[1,-1],[1,1],[-1,1]]
  .map(([u,v]) => [u*w/2, v*d/2]).map(turn(x,y,a))
function oval(x,y,w,d=w,a=0,n=24) {
  return Array.from({length:n}, (_,i) => [Math.cos(2*Math.PI*i/n)*w/2, Math.sin(2*Math.PI*i/n)*d/2]).map(turn(x,y,a))
}
function rounded(x,y,w,d,r,a=-12) {
  return [[1,1],[-1,1],[-1,-1],[1,-1]].flatMap(([u,v],i) =>
    Array.from({length:9},(_,k) => {
      const t = (i + k/8) * Math.PI/2
      return [(w/2-r)*u + r*Math.cos(t), (d/2-r)*v + r*Math.sin(t)]
    })).map(turn(x,y,a))
}
const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1]) - (c[0]-a[0])*(b[1]-a[1])
const tri = (a,b,c,color) => current.push([a,b,c,color])
function quad(a,b,c,d,color) {
  tri(a,b,c,color)
  tri(a,c,d,color)
}
function sides(lower, upper, color) {
  lower.forEach((p,i) => {
    const j = (i+1)%lower.length
    quad(p,lower[j],upper[j],upper[i],color)
  })
}
// 耳切法处理校界、转角楼和机翼等非凸轮廓。
function solid(points,z,top,base=z,side=top) {
  const p = points.map(([x,y]) => [x,y,z])
  if (p.reduce((s,v,i) => s+cross([0,0],v,p[(i+1)%p.length]),0)<0) p.reverse()
  const bottom = v => [v[0],v[1],base]
  if (z>base) sides(p.map(bottom),p,side)
  while (p.length>=3) {
    const i = p.findIndex((b,k) => {
      const a = p[(k+p.length-1)%p.length], c = p[(k+1)%p.length]
      return cross(a,b,c)>1e-6 && !p.some(v => v!==a && v!==b && v!==c &&
        cross(a,b,v)>=-1e-7 && cross(b,c,v)>=-1e-7 && cross(c,a,v)>=-1e-7)
    })
    if (i<0) throw Error('请检查多边形 ' + JSON.stringify(p))
    const a = p[(i+p.length-1)%p.length], b = p[i], c = p[(i+1)%p.length]
    tri(a,b,c,top)
    if (z>base) tri(bottom(c),bottom(b),bottom(a),side)
    p.splice(i,1)
  }
}
function line(points,width,color,z=1,loop=false) {
  points.forEach(([x,y],i) => {
    if (i || loop) {
      const [a,b] = points[(i+points.length-1)%points.length]
      const scale = width/2 / Math.hypot(x-a,y-b)
      const u = (y-b)*scale, v = (a-x)*scale
      quad([a-u,b-v,z],[a+u,b+v,z],[x+u,y+v,z],[x-u,y-v,z],color)
    }
    if (width>3) solid(oval(x,y,width,width,0,8),z,color)
  })
}
const campus = [[69,19],[815,19],[872,314],[897,345],[937,503],[1026,544],[1090,543],[1135,494],[1236,510],[1409,442],[1509,616],[1660,759],[1660,923],[1527,1090],[1511,1143],[1254,1198],[1307,1434],[1296,1522],[1322,1540],[1297,1657],[1207,1862],[1140,1884],[1160,1936],[1209,1945],[1224,1995],[1161,2015],[1200,2061],[1184,2107],[1210,2146],[1300,2170],[1416,2154],[1528,2216],[1515,2329],[1564,2396],[1583,2512],[1216,2593],[1202,2526],[1047,2564],[1121,2902],[713,2977],[628,2629],[444,1853],[353,1460],[216,838]]
group('校园边界与草坪')
solid(campus,0,'c9de98',-29,'92b477')
solid(campus.map(([x,y])=>[846+(x-846)*.998,1495+(y-1495)*.999]),-28,'98b07a',-37,'789666')
const pathColor = 'fff9df'
line(campus,4,'aabe7d',.2,true)
group('湖面与岸线')
for (const lake of [rounded(581,1845,115,219,24),[[1349,2455],[1415,2435],[1460,2387],[1481,2385],[1488,2420],[1513,2432],[1527,2409],[1550,2435],[1556,2490],[1527,2495],[1482,2484],[1436,2502],[1399,2540],[1376,2541],[1357,2511]]]) {
  solid(lake,1,'73c6c7',.1,'67a7ae')
  line(lake,10,'f7f1ce',1.2,true)
  line(lake,4,'91bcb2',1.4,true)
}
for (const [x,y] of [[560,1777],[620,1894],[557,1801],[576,1922],[1473,2458],[1417,2480],[1442,2469]]) {
  line([[x-11,y],[x+11,y-4]],2,'b4e8d9',1.7)
}

let seed = 15
function random() {
  seed = seed * 16807 % 2147483647
  return seed / 2147483647
}
function tree(x,y,r=9+random()*4) {
  const h = r*(1.6+random()*.75)
  const color = ['6fac71','8fc164','539e76','a1c963','72b279'][Math.floor(random()*5)]
  const [u,v]=turn(0,0,12)([x-1498,y-851])
  if ((Math.abs(u)<121 && Math.abs(v)<111) || Math.hypot(x-1042,y-1214)<47 ||
    (x>851 && y<307) || (x<427 && y>1500 && y<1610)) return
  solid(oval(x,y,r*.38,r*.38,0,5),h,'876547',0)
  const ring = (s,z) => oval(x,y,r*2*s,r*2*s,0,8).map(p=>[...p,h+z*r])
  const levels = [[.43,-.8],[1,0],[.82,.75],[.38,1.12]].map(t=>ring(...t))
  for (let i=1;i<levels.length;i++) sides(levels[i-1],levels[i],color)
  levels[3].forEach((v,i) => {
    tri(v,levels[3][(i+1)%8],[x,y,h+r*1.24],color)
    tri(levels[0][(i+1)%8],levels[0][i],[x,y,h-r],color)
  })
}
function avenue(points,offset=0,spacing=30) {
  for (let i=1;i<points.length;i++) {
    const [x,y] = points[i-1], [u,v] = points[i]
    const len = Math.hypot(u-x,v-y)
    for (let t=spacing*.55;t<len-6;t+=spacing+random()*6) {
      tree(x+((u-x)*t-(v-y)*offset)/len,y+((v-y)*t+(u-x)*offset)/len)
    }
  }
}
group('林荫道')
avenue([...campus,campus[0]],16,29)
function road(points,w=19,trees=0) {
  group('校园路网')
  line(points,w+4,'b8c689',.55)
  line(points,w,pathColor,1)
  group('林荫道')
  if (trees) avenue(points,trees*(w/2+12),32)
}
road([[93,36],[354,33],[393,234],[139,288],[93,36]],12)
road([[106,118],[166,110],[236,131],[375,103]],10)
road([[124,230],[211,205],[269,206],[379,181]],10)
road([[143,287],[170,422],[245,834],[311,1118],[350,1156],[401,1413],[456,1452],[486,1623],[463,1694],[524,1962],[549,1997],[615,2221],[643,2416],[666,2603]],21)
road([[155,420],[542,337],[562,399],[651,394],[675,419],[765,836],[788,848],[986,790],[1133,564],[1426,497],[1490,650]],17,-1)
road([[180,503],[653,402]],15,-1)
road([[219,834],[730,723]],19,-1)
road([[239,866],[743,758]],12,-1)
road([[333,485],[411,823],[452,997],[487,1111]],13)
road([[501,449],[580,775],[610,909]],13)
road([[328,1155],[634,1081],[660,1060],[767,853],[944,808],[982,959],[1011,989],[1216,1112],[1235,1135],[1295,1447],[1276,1507],[1242,1536],[1166,1561],[1076,1701],[1060,1751],[1083,1880],[1130,2071],[1203,2185],[1378,2198],[1457,2191],[1483,2247],[1492,2325],[1544,2388]],20,1)
road([[548,1994],[1082,1876],[1178,1854],[1269,1651]],20,-1)
road([[612,2223],[890,2166]],14,-1)
road([[1167,2479],[1144,2310],[1160,2259],[1204,2188]],18)
road([[620,2612],[1180,2485],[1253,2539],[1357,2517]],20,-1)
road([[1180,2485],[1168,2401],[1310,2377],[1364,2387],[1494,2324]],12)
road([[984,789],[1347,1010],[1411,920],[1350,671],[1516,640]],20,1)
road([[1091,637],[1411,859]],17)
road([[1134,897],[1224,715],[1346,670],[1292,533]],16,-1)
road([[890,603],[1126,557]],11)
road([[639,1100],[680,1272],[706,1446],[769,1671]],13,1)
road([[513,1150],[644,1711],[706,1955]],14)
road([[448,1452],[885,1360],[924,1372],[974,1619],[472,1720]],15,-1)
road([[794,1666],[841,1924]],14)
road([[929,1621],[991,1898]],14)
road([[639,1812],[1043,1725]],14)
road([[448,1000],[695,947]],11)
road([[267,1008],[568,944]],11)
road([[502,811],[548,1096]],10)
road([[746,2190],[811,2564]],18)
road([[907,2227],[983,2519]],12)
road([[692,1966],[741,2189]],12)
road([[1190,2387],[1171,2316],[1215,2253],[1321,2232],[1354,2376]],10)
road([[678,2626],[744,2933],[1091,2866],[1021,2543]],12)



// 每个楼群以原图标注命名。局部坐标由中心点、长边、进深、层数、朝向构成。
const dorm = ['ffcfab','f5ad89','865f59']
const school = ['fff6dc','ffedc1','527083']
const publicHall = ['ffe2a0','ffd584','907053']
const blue = ['e2f8f9','bce1eb','416582']
const ink = '495b58'
function block(p,floors,style) {
  const [roof,walls,glass]=style
  const height=floors*9+3
  solid(p,height,roof)
  tri([...p[2],0],[...p[1],0],[...p[0],0],walls)
  tri([...p[3],0],[...p[2],0],[...p[0],0],walls)
  const level = z=>p.map(v=>[...v,z])
  // 按层拼接外墙，避免玻璃和墙体共面闪烁。
  sides(level(0),level(2),ink)
  for(let floor=0;floor<floors;floor++) {
    const z = floor*9
    sides(level(z+2),level(z+4),walls)
    sides(level(z+4),level(z+8),glass)
    sides(level(z+8),level(z+11),walls)
  }
  p.forEach(([x,y],index)=>{
    const [endX,endY]=p[(index+1)%p.length]
    const dx=endX-x,dy=endY-y,length=Math.hypot(dx,dy)
    if(length<9) return
    const at=(distance,z)=>[x+dx*distance/length+dy*.18/length,y+dy*distance/length-dx*.18/length,z]
    for(let window=0;window<Math.ceil(length/13);window++) {
      const distance=window*length/Math.ceil(length/13)
      quad(at(distance,1),at(distance+2,1),at(distance+2,height-1),at(distance,height-1),window?walls:ink)
    }
  })
  sides(level(height-1),level(height),ink)
  line(p,2.5,ink,height+.2,true)
}
function wing(x,y,w,d,f=5,a=-12,style=school) {
  block(rect(x,y,w,d,a),f,style)
}
function bars(name,list,style=school) {
  group(name)
  for(const [x,y,w,d,f,a] of list) wing(x,y,w,d,f,a,style)
}
function skylights(x,y,w,d,count,z,a=-12) {
  for(let k=0;k<count;k++) {
    const [px,py]=turn(x,y,a)([(k-(count-1)/2)*w/count,0])
    solid(rect(px,py,w/count*.57,d,a),z+3,'91bdc9',z,'557689')
  }
}
for(const [i,x,y,w,a] of [[1,176,258,57,-12],[2,150,156,58,-12],[3,130,70,58,-12],[4,302,233,143,-12],[5,300,151,120,-12],[6,261,64,141,0]]) {
  bars(i+'号教职工宿舍',[[x,y,w,28,5,a]],dorm)
}
group('特种车辆训练场地')
solid([[377,36],[789,36],[811,136],[418,222]],1.3,'c4cfc3')
line([[450,187],[432,60],[523,59],[549,148],[625,134],[605,73],[746,59],[766,129]],15,'929f9c',1.5)
for(let i=0;i<5;i++) line([[660+25*i,52],[678+25*i,135]],2,'fff7dc',2)
group('无人机跑道与停机坪')
solid(rect(490,278,725,48,-12.5),2,'76888b',0,'596f6e')
solid(rect(614,309,141,80),1,'adb5b2')
for(let i=-10;i<=10;i++) {
  const [x,y]=turn(490,278,-12.5)([i*31,0])
  solid(rect(x,y,17,3,-12.5),2.6,'fff8dc')
}
for(const s of [-1,1]) for(let i=-2;i<=2;i++){
  const [x,y]=turn(490,278,-12.5)([s*337,i*7])
  solid(rect(x,y,31,4,-12.5),2.5,'fff7e3')
}
bars('无人设备辅助用房',[[625,353,116,25,2]],blue)
for (const [i,...list] of [
  [1,[293,683,114,30,6],[308,761,116,30,6],[354,710,18,82,3]],
  [2,[452,615,120,31,6],[470,692,117,31,6],[404,657,20,75,3]],
  [3,[254,523,116,30,6],[272,605,115,30,6],[326,553,19,83,3]],
  [4,[426,486,116,31,6]],[5,[565,455,116,31,6]],
  [6,[239,445,117,31,6]],[7,[378,415,116,31,6]],
  [8,[875,2425,119,31,6],[893,2501,120,31,6],[825,2473,21,86,4]],
  [9,[854,2266,116,31,6],[870,2342,119,31,6],[798,2299,24,90,4]],
  [10,[667,2308,116,31,6],[683,2386,117,31,6],[730,2340,18,93,4]],
  [11,[660,2230,118,30,6],[715,2251,17,61,3]],
  [12,[1150,1840,78,30,6],[1185,1816,52,32,6,-57],[1123,1822,30,34,6]],
  [13,[1147,1747,31,56,6],[1152,1703,66,35,6,-57],[1183,1694,34,28,5,31]],
  [14,[1196,1629,57,31,6,-56],[1229,1602,70,31,6],[1255,1623,30,34,5]]
]) bars(i+'号学生宿舍',list,dorm)

bars('第一食堂',[[608,601,103,128,4],[568,580,22,92,3],[638,657,97,21,2]],publicHall)
skylights(610,593,66,60,5,39)
bars('第二食堂',[[704,2491,84,103,4],[711,2539,103,23,3]],publicHall)
skylights(701,2487,53,39,4,39)
bars('蓝天剧院',[[765,704,22,117,4]],publicHall)
solid(rounded(835,695,147,116,55),42,'ffe5a4',1,'b37f4e')
solid(rounded(835,695,124,96,45),47,'fff0bd',42,'ce9753')
line(rounded(835,695,147,116,55),3,ink,42.3,true)
bars('2号看台',[[724,480,22,216,2]],blue)
bars('1号看台',[[881,2734,22,181,2]],blue)
bars('红星体育馆',[[794,2709,112,159,5],[864,2838,106,42,3]],blue)
skylights(794,2709,80,73,8,48)
bars('射击馆',[[1498,851,219,198,4],[1584,862,48,148,5],[1439,913,57,103,5]],blue)
skylights(1499,800,166,39,10,39)
bars('国际生宿舍区食堂',[[1115,752,84,87,3,32]],publicHall)
for(const [i,...list] of [
  [1,[1107,867,118,32,6,32],[1063,934,118,32,6,32],[1123,919,22,69,3,32]],
  [2,[1290,984,120,32,6,32],[1249,1054,120,32,6,32],[1221,989,19,78,3,32]],
  [3,[1204,593,106,32,6],[1146,626,57,32,6,-57],[1231,669,94,32,6],[1250,634,19,58,3]],
  [4,[1375,555,117,32,6],[1391,633,117,32,6],[1338,600,20,69,3]]
]) bars(i+'号国际生宿舍',list,dorm)
bars('国际教育学院楼',[[1257,831,136,27,4,32],[1204,802,24,50,5,32],[1309,864,24,50,5,32],[1269,811,33,39,5,32]])
bars('航空制造学院',[[356,859,146,39,5],[324,915,32,72,4]])
bars('航空维修学院',[[410,1091,146,39,5],[355,1052,35,62,4]])
bars('学院楼报告厅',[[330,984,58,43,3]])
solid(oval(317,988,41,42),26,'ffefc7',0,'948969')
bars('航空智能装备学院',[[468,932,127,34,5]])
bars('学院楼北翼',[[484,842,42,54,4],[534,847,50,86,4]])
bars('1号预留发展学院',[[671,831,114,38,5],[652,891,22,78,3]])
bars('民航与低空经济学院',[[635,952,119,37,5]])
bars('无人装备应用学院',[[577,1051,118,36,5],[610,997,32,59,4]])
bars('1号公共教学楼',[[477,1286,108,36,6],[489,1386,128,34,6],[431,1347,46,67,5],[522,1321,17,68,4]])
bars('2号公共教学楼',[[446,1185,123,38,6],[401,1244,42,67,5],[495,1222,14,73,4]])
bars('3号公共教学楼',[[589,1154,108,35,6],[618,1241,104,43,6],[637,1193,32,64,5],[566,1200,14,69,4]])
group('教学楼报告厅')
solid(oval(620,1296,78,66,-12),28,'fff1cd',0,'9c866b')
line(oval(620,1296,78,66,-12),3,ink,28.5,true)
bars('航空电子与信息学院',[[560,1683,124,36,5]])
bars('理实教学中心',[[768,1896,124,43,5],[737,1753,128,40,5],[752,1820,124,74,3],[968,1850,128,44,5],[868,1872,106,20,2]])
skylights(750,1823,91,43,6,30)
bars('核技术应用学院',[[800,1990,112,37,5],[801,2091,71,36,5],[764,2042,14,78,3]])
bars('导弹学院',[[980,1949,115,37,5],[1020,2041,70,38,5],[1035,1995,14,77,3]])
bars('多功能厅',[[920,2070,51,33,4],[912,2064,166,11,2]])
solid(oval(914,2082,65,65),24,'fff1cd',0,'998768')
bars('2号预留学院',[[1034,2140,110,38,5,-55]])
bars('行政办公楼',[[602,2032,106,34,5],[626,2144,108,36,5],[648,2081,35,92,6],[577,2094,12,97,3]],publicHall)
bars('学生事务中心',[[1005,1686,106,32,4],[1022,1631,32,56,5]],blue)
solid(oval(990,1652,77,76),31,'e4f8fa',0,'5d8190')
bars('学术交流中心',[[1281,2399,81,32,4],[1303,2432,26,62,3],[1258,2461,63,48,5],[1301,2462,59,19,3]],publicHall)
solid(oval(1225,2468,40,40),22,'ffedba',0,'ae885a')
group('专家楼')
for(const [x,y] of [[1232,2236],[1268,2224],[1305,2219],[1202,2272],[1183,2311],[1186,2355],[1221,2361],[1257,2357],[1293,2346],[1387,2217],[1422,2220],[1451,2254],[1447,2292],[1467,2340],[1436,2361],[1412,2397],[1357,2418]]) {
  wing(x,y,23,24,2,-12,dorm)
  solid(rect(x,y,16,12),25,'f4a581',21,'ad6952')
}


// 正大门至图书馆的景观轴
group('正大门广场')
solid(rect(587,1520,414,125),1.8,'f5e6cd')
for (const x of [-56,66]) for(const y of [-31,31]) {
  const [a,b]=turn(587,1520)([x,y])
  solid(rect(a,b,x<0?78:128,20),3,'80b779',1.9,'abb483')
  avenue(rect(a,b,x<0?65:111,3).slice(0,2),0,26)
}
bars('正大门',[[431,1493,40,24,2],[454,1607,40,24,2]],blue)
for (const y of [-42,42]) {
  const [a,b]=turn(436,1552)([0,y])
  solid(rect(a,b,18,11),38,'fff4dd',1,'e5c398')
}
solid(rect(436,1552,21,102),42,'fff6d8',34,'c38857')
bars('图书馆',[[808,1353,127,31,5],[860,1587,127,33,5],[833,1471,65,224,6],[785,1479,35,89,4],[835,1470,78,76,7]],blue)
solid(oval(835,1470,50,50),71,'9fcdd3',66,'598ba2')
solid(oval(835,1470,34,34),74,'c8eced',71,'669295')
solid(rounded(922,1449,80,82,36),32,'dff7fb',0,'548799')
for(const y of [-35,35]) {
  const [x,v]=turn(880,1459)([0,y])
  solid(rect(x,v,54,7),27,'ffedc8',22,'8a9c9b')
}
for(const [x,y] of [[816,1397],[852,1547]]) skylights(x,y,44,39,4,57)
group('蓝天及红星体育场')
function stadium(x,y,w,d) {
  const at=turn(x,y)
  const track=(inset)=>rounded(x,y,w-2*inset,d-2*inset,w/2-inset-.05)
  solid(track(0),2.4,'f8e6ba',0,'e0dba8')
  solid(track(5),2.8,'df846a')
  for(let k=0;k<=4;k++) line(track(5+k*4),1,'fff0cc',3,true)
  solid(track(22),3.3,'84be72')
  for(let i=-4;i<=4;i+=2) solid(rect(...at([0,i*19]),110,19),3.5,'91c87a')
  const white='fff9d9'
  line(rect(x,y,106,174),2,white,4,true)
  line([[-53,0],[53,0]].map(at),2,white,4)
  line(oval(x,y,34),2,white,4,true)
  for(const s of [-1,1]) {
    line(rect(...at([0,s*73]),61,28),2,white,4,true)
    line(rect(...at([0,s*82]),31,10),2,white,4,true)
    solid(rect(...at([0,s*90]),25,6),8,white,4,'cad2b5')
  }
}
stadium(821,456,173,315)
stadium(979,2727,174,305)
group('篮球及网球场')
function courts(x,y,n,m,w=31,d=57) {
  const rot=turn(x,y)
  solid(rect(x,y,n*w+4,m*d+4),1.6,'f7ebcd')
  for(let i=0;i<n;i++) for(let j=0;j<m;j++) {
    const [a,b]=rot([(i-(n-1)/2)*w,(j-(m-1)/2)*d])
    solid(rect(a,b,w-1,d-1),2,'589eaa')
    line(rect(a,b,w-6,d-7),1.3,'e5f5dc',2.3,true)
    line([[-w*.45,0],[w*.45,0]].map(turn(a,b)),1.4,'fff8d9',2.4)
    line(oval(a,b,10,10,0,12),1,'fff8d9',2.4,true)
  }
}
courts(435,553,4,1)
courts(973,566,2,1)
courts(984,654,3,2)
courts(1040,607,1,1)
courts(1427,722,4,1)
courts(813,2191,5,1,30,49)
courts(1001,2411,2,2,41,74)
courts(1105,2396,2,2,36,66)
courts(699,2750,2,3,29,66)
courts(825,2902,6,1,32,48)
group('训练场')
solid([[1256,1127],[1325,1114],[1396,990],[1506,1075],[1481,1130],[1264,1180]],1.5,'a8c08c')
group('航空展示区步道')
for(const points of [
  [[768,858],[904,857],[951,931],[936,984],[887,1005],[839,982],[824,928],[857,861]],
  [[755,883],[698,1027],[692,1099],[723,1143],[801,1172],[875,1096],[945,1097],[1045,1137],[1109,1055]],
  [[669,1201],[802,1192],[869,1242],[944,1241],[1015,1295],[1040,1354],[996,1418],[922,1437]],
  [[796,1179],[787,1100],[764,1052],[808,975],[838,945]],
  [[875,1092],[866,1028],[883,999]],[[936,992],[976,1068],[1044,1136],[1164,1205],[1249,1205]],
  [[940,1244],[973,1188],[1005,1169],[1070,1162],[1222,1227]],
  [[1037,1353],[1089,1377],[1103,1464],[1148,1494],[1248,1473],[1291,1445]],
  [[1095,1452],[1084,1536],[1000,1558]],[[1100,1428],[1116,1324],[1168,1283],[1237,1244]]
]) line(points,8,'fff5d9',1.2)
for(const [x,y,rx,ry,n] of [[1128,1374,97,84,64],[916,1341,58,42,21],[1001,1515,69,32,22],[771,1240,76,30,21],[733,1175,42,16,8],[1069,1247,83,42,29],[1080,2040,34,51,10],[1010,2244,74,44,30],[1197,1739,26,35,10],[868,271,20,32,6]]) {
  for(let i=0;i<n;i++) {
    const a=random()*6.28,r=Math.sqrt(random())
    tree(x+rx*r*Math.cos(a),y+ry*r*Math.sin(a),7+random()*10)
  }
}
group('飞机展台与停机坪')
const plane=[[0,-47],[4,-40],[5,-12],[44,11],[44,17],[5,6],[3,30],[16,40],[16,44],[0,40],[-16,44],[-16,40],[-3,30],[-5,6],[-44,17],[-44,11],[-5,-12],[-4,-40]]
for(const [x,y,w,a] of [[887,929,108,123],[804,1017,60,116],[907,1042,53,124],[828,1083,56,124],[744,1091,79,-50],[889,1149,55,125],[972,1108,52,112],[1042,1214,59,125]]) {
  solid(oval(x,y,w,w*.91,a),3,'f2e7ca',.2,'b9b197')
  const at=turn(x,y,a),k=w/110
  solid(plane.map(([u,v])=>at([u*k,v*k])),11,'fffdf2',7,'537e8b')
  solid(rounded(x,y,k*10,k*82,4*k,a),14,'fffef5',4,'8fb1bc')
  solid(rect(...at([0,-28*k]),k*7,k*8,a),15,'4f8395')
  solid(rect(...at([0,31*k]),2,14*k,a),22,'6fa3b8',14,'407a93')
}
for(const [x,y] of [[968,1051],[1183,1170]]) {
  solid(oval(x,y,42),2,'8cb29b')
  line(oval(x,y,37),2,'fff6df',3,true)
  for(const dx of [-6,6]) line([[x+dx,y-10],[x+dx,y+10]],3,'fff6df',3)
  line([[x-6,y],[x+6,y]],3,'fff6df',3)
}
const bytes = saveModel(groups)
const preview = await render(groups,sharp)
console.log({groups:groups.size,bytes,preview})

