import { Canvas, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'
import { MaterialIcons } from 'taro-icons'
import './index.css'

const CAMPUS_MODEL_URL = 'https://school.paditianxiu.cn/public/models/jh-fz.glb'

type ModelStatus = 'loading' | 'ready' | 'error'

type CanvasNode = {
  width: number
  height: number
  getContext: (type: 'webgl', attributes?: WebGLContextAttributes) => WebGLRenderingContext | null
  requestAnimationFrame?: (callback: () => void) => number
  cancelAnimationFrame?: (id: number) => void
}

type ModelViewer = {
  draw: () => void
  move: (from: ActiveTouch, to: ActiveTouch) => void
  reset: () => void
  focus: (name: string) => void
  destroy: () => void
}

type TouchPoint = {
  x?: number
  y?: number
  clientX?: number
  clientY?: number
  pageX?: number
  pageY?: number
}

type ActiveTouch = { x: number; y: number; distance: number; touchCount: number }
type MapTouchEvent = {
  type: string
  touches?: TouchPoint[]
  preventDefault?: () => void
  stopPropagation?: () => void
}

type BuildingItem = {
  name: string
  subtitle: string
  category: string
  x: number
  y: number
  height: number
}

type BuildingLabel = { name: string; category: string; x: number; y: number; width: number; height: number }

// 与校园模型导出脚本中的平面坐标和屋顶高度使用同一比例。
const buildingItems: BuildingItem[] = [
  { name: '图书馆', subtitle: '阅读与学习', category: '常用', x: 835, y: 1468, height: 74 },
  { name: '正大门', subtitle: '校园入口', category: '常用', x: 436, y: 1552, height: 42 },
  { name: '第一食堂', subtitle: '学生餐厅', category: '生活', x: 605, y: 602, height: 39 },
  { name: '第二食堂', subtitle: '学生餐厅', category: '生活', x: 705, y: 2480, height: 42 },
  { name: '航空制造学院', subtitle: '学院楼', category: '教学', x: 356, y: 859, height: 48 },
  { name: '航空维修学院', subtitle: '学院楼', category: '教学', x: 410, y: 1091, height: 48 },
  { name: '1号公共教学楼', subtitle: '教学楼', category: '教学', x: 477, y: 1336, height: 57 },
  { name: '2号公共教学楼', subtitle: '教学楼', category: '教学', x: 440, y: 1210, height: 57 },
  { name: '3号公共教学楼', subtitle: '教学楼', category: '教学', x: 600, y: 1195, height: 57 },
  { name: '1号理实教学中心', subtitle: '教学楼', category: '教学', x: 768, y: 1896, height: 48 },
  { name: '2号理实教学中心', subtitle: '教学楼', category: '教学', x: 737, y: 1753, height: 48 },
  { name: '3号理实教学中心', subtitle: '教学楼', category: '教学', x: 968, y: 1850, height: 48 },
  { name: '行政办公楼', subtitle: '行政办公', category: '常用', x: 648, y: 2081, height: 57 },
  { name: '学生事务中心', subtitle: '学生服务', category: '常用', x: 1000, y: 1662, height: 31 },
  { name: '1号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 300, y: 722, height: 57 },
  { name: '2号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 460, y: 654, height: 57 },
  { name: '3号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 265, y: 560, height: 57 },
  { name: '4号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 426, y: 486, height: 57 },
  { name: '5号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 565, y: 455, height: 57 },
  { name: '6号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 239, y: 445, height: 57 },
  { name: '7号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 378, y: 415, height: 57 },
  { name: '8号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 884, y: 2463, height: 57 },
  { name: '9号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 862, y: 2304, height: 57 },
  { name: '10号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 675, y: 2347, height: 57 },
  { name: '11号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 670, y: 2233, height: 57 },
  { name: '12号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 1165, y: 1828, height: 57 },
  { name: '13号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 1150, y: 1725, height: 57 },
  { name: '14号学生宿舍', subtitle: '学生宿舍', category: '住宿', x: 1212, y: 1616, height: 57 },
  { name: '蓝天体育场', subtitle: '运动场地', category: '运动', x: 821, y: 456, height: 4 },
  { name: '红星体育场', subtitle: '运动场地', category: '运动', x: 979, y: 2727, height: 4 },
  { name: '红星体育馆', subtitle: '体育馆', category: '运动', x: 793, y: 2712, height: 48 },
  { name: '射击馆', subtitle: '运动场馆', category: '运动', x: 1503, y: 865, height: 39 },
  { name: '蓝天剧院', subtitle: '文化场馆', category: '常用', x: 834, y: 697, height: 47 },
  { name: '学术交流中心', subtitle: '交流活动', category: '常用', x: 1263, y: 2457, height: 48 }
]

const buildingCategories = ['常用', '教学', '住宿', '生活', '运动']

function layoutLabels(labels: BuildingLabel[], selected: string, category: string) {
  const priority = (label: BuildingLabel) => label.name === selected ? 2 : Number(label.category === category)
  const visible: BuildingLabel[] = []
  for (const label of [...labels].sort((a, b) => priority(b) - priority(a))) {
    const overlaps = visible.some(other =>
      Math.abs(label.x - other.x) < (label.width + other.width) / 2 &&
      Math.abs(label.y - other.y) < label.height
    )
    if (!overlaps) visible.push(label)
  }
  return visible
}

type GltfAccessor = {
  bufferView: number
  byteOffset?: number
  componentType: number
  count: number
  type: string
  normalized?: boolean
  min?: number[]
  max?: number[]
}

type GltfBufferView = {
  byteOffset?: number
  byteLength: number
  byteStride?: number
}

type GltfPrimitive = {
  attributes: { POSITION?: number; NORMAL?: number; COLOR_0?: number }
  mode?: number
}

type GltfDocument = {
  asset: { version: string }
  buffers: Array<{ byteLength: number }>
  bufferViews: GltfBufferView[]
  accessors: GltfAccessor[]
  meshes: Array<{ primitives: GltfPrimitive[] }>
}

function decodeGlbJson(bytes: Uint8Array) {
  let encoded = ''
  for (let index = 0; index < bytes.length; index += 8192) {
    encoded += String.fromCharCode(...bytes.subarray(index, Math.min(index + 8192, bytes.length)))
  }

  return decodeURIComponent(Array.from(encoded, character => {
    return `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`
  }).join(''))
}

function readGlb(buffer: ArrayBuffer) {
  const view = new DataView(buffer)
  if (view.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) {
    throw new Error('模型文件格式无效')
  }

  const declaredLength = view.getUint32(8, true)
  if (declaredLength > view.byteLength || declaredLength < 20) throw new Error('模型文件不完整')
  let offset = 12
  let document: GltfDocument | null = null
  let binaryChunk: Uint8Array | null = null

  while (offset + 8 <= declaredLength) {
    const chunkLength = view.getUint32(offset, true)
    const chunkType = view.getUint32(offset + 4, true)
    const chunkStart = offset + 8
    const chunkEnd = chunkStart + chunkLength
    if (chunkEnd > declaredLength) throw new Error('模型数据块不完整')
    if (chunkType === 0x4e4f534a) {
      document = JSON.parse(decodeGlbJson(new Uint8Array(buffer, chunkStart, chunkLength))) as GltfDocument
    } else if (chunkType === 0x004e4942) {
      binaryChunk = new Uint8Array(buffer, chunkStart, chunkLength)
    }
    offset = chunkEnd
  }

  if (!document || !binaryChunk || document.asset.version !== '2.0' || !document.meshes?.length) {
    throw new Error('模型结构无法识别')
  }
  return { document, binaryChunk }
}

function readModelCache(filePath: string) {
  return new Promise<ArrayBuffer | null>(resolve => {
    try {
      Taro.getFileSystemManager().readFile({
        filePath,
        success: result => resolve(result.data instanceof ArrayBuffer ? result.data : null),
        fail: () => resolve(null)
      })
    } catch {
      resolve(null)
    }
  })
}

function writeModelCache(filePath: string, data: ArrayBuffer) {
  return new Promise<void>(resolve => {
    try {
      Taro.getFileSystemManager().writeFile({ filePath, data, success: () => resolve(), fail: () => resolve() })
    } catch {
      resolve()
    }
  })
}

function matrixMultiply(left: Float32Array, right: Float32Array) {
  const result = new Float32Array(16)

  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 4; row++) {
      result[column * 4 + row] =
        left[row] * right[column * 4] +
        left[4 + row] * right[column * 4 + 1] +
        left[8 + row] * right[column * 4 + 2] +
        left[12 + row] * right[column * 4 + 3]
    }
  }

  return result
}

function hasFiniteValues(values: ArrayLike<number>) {
  for (let index = 0; index < values.length; index += 1) {
    if (!Number.isFinite(values[index])) return false
  }
  return true
}

function translationMatrix(x: number, y: number, z: number) {
  return new Float32Array([
    1, 0, 0, 0,
    0, 1, 0, 0,
    0, 0, 1, 0,
    x, y, z, 1
  ])
}

function rotationXMatrix(angle: number) {
  const cosine = Math.cos(angle)
  const sine = Math.sin(angle)
  return new Float32Array([
    1, 0, 0, 0,
    0, cosine, sine, 0,
    0, -sine, cosine, 0,
    0, 0, 0, 1
  ])
}

function rotationYMatrix(angle: number) {
  const cosine = Math.cos(angle)
  const sine = Math.sin(angle)
  return new Float32Array([
    cosine, 0, -sine, 0,
    0, 1, 0, 0,
    sine, 0, cosine, 0,
    0, 0, 0, 1
  ])
}

function createMapCamera(width: number, height: number, minimum: number[], maximum: number[]) {
  const size = maximum.map((value, axis) => value - minimum[axis])
  const center = minimum.map((value, axis) => (value + maximum[axis]) / 2)
  // 固定鸟瞰角度。正交投影只缩放屏幕坐标，模型深度始终保持在裁剪范围内。
  const rotation = matrixMultiply(rotationXMatrix(0.78), rotationYMatrix(-0.09))
  const model = matrixMultiply(rotation, translationMatrix(-center[0], -center[1], -center[2]))
  const span = (row: number) => size.reduce((sum, length, axis) => sum + Math.abs(rotation[4 * axis + row]) * length, 0)
  const fit = 0.94 * Math.min(width / span(0), height / span(1))
  const depth = Math.hypot(...size)
  if (!Number.isFinite(fit) || fit <= 0 || !Number.isFinite(depth) || depth <= 0) throw new Error('校园模型尺寸无效')

  const anchors = buildingItems.map(building => {
    const x = (building.x - 840) * 0.5
    const y = building.height * 0.5
    const z = (building.y - 1500) * 0.5
    const project = (row: number) => model[row] * x + model[row + 4] * y + model[row + 8] * z + model[row + 12]
    // 按地图可用宽度估算标签在屏幕上的占位，避让相邻名称。
    const unit = width / 706
    const textWidth = Array.from(building.name).reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? 21 : 13), 0)
    return {
      name: building.name, category: building.category, x: project(0), y: -project(1),
      width: (textWidth + 24) * unit, height: 39 * unit
    }
  })

  let scale = fit
  let offsetX = 0
  let offsetY = 0

  // 校园轮廓不规则。每次手势都约束偏移，使视野内至少保留一处校园地标。
  const constrain = () => {
    const limitX = width * 0.38
    const limitY = height * 0.38
    let nearest = Infinity
    let correctionX = 0
    let correctionY = 0
    for (const anchor of anchors) {
      const x = anchor.x * scale + offsetX
      const y = anchor.y * scale + offsetY
      const dx = Math.max(-limitX, Math.min(limitX, x)) - x
      const dy = Math.max(-limitY, Math.min(limitY, y)) - y
      if (dx === 0 && dy === 0) return
      const distance = dx * dx + dy * dy
      if (distance < nearest) {
        nearest = distance
        correctionX = dx
        correctionY = dy
      }
    }
    offsetX += correctionX
    offsetY += correctionY
  }

  return {
    model,
    move(from: ActiveTouch, to: ActiveTouch) {
      if (from.touchCount !== to.touchCount) return
      const ratio = from.distance > 0 && to.distance > 0 ? to.distance / from.distance : 1
      const nextScale = Math.max(fit, Math.min(fit * 5, scale * ratio))
      // 保持双指中点下的建筑随手指移动，单指拖动时比例为 1。
      const x = to.x - width / 2 - (from.x - width / 2 - offsetX) * nextScale / scale
      const y = to.y - height / 2 - (from.y - height / 2 - offsetY) * nextScale / scale
      if (!hasFiniteValues([nextScale, x, y])) return
      offsetX = x
      offsetY = y
      scale = nextScale
      constrain()
    },
    focus(name: string) {
      const anchor = anchors.find(item => item.name === name)
      if (!anchor) return
      scale = Math.max(scale, fit * 3)
      offsetX = -anchor.x * scale
      offsetY = -anchor.y * scale
    },
    reset() {
      scale = fit
      offsetX = 0
      offsetY = 0
    },
    frame() {
      const projection = new Float32Array([
        2 * scale / width, 0, 0, 0,
        0, 2 * scale / height, 0, 0,
        0, 0, -1 / depth, 0,
        2 * offsetX / width, -2 * offsetY / height, 0, 1
      ])
      const labels = anchors.map(anchor => ({
        ...anchor,
        x: width / 2 + offsetX + anchor.x * scale,
        y: height / 2 + offsetY + anchor.y * scale
      })).filter(label => label.x >= 0 && label.x <= width && label.y >= 0 && label.y <= height)
      return { mvp: matrixMultiply(projection, model), labels }
    }
  }
}

function createShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)
  if (!shader) throw new Error('无法创建模型着色器')

  gl.shaderSource(shader, source)
  gl.compileShader(shader)

  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || '模型着色器编译失败'
    gl.deleteShader(shader)
    throw new Error(message)
  }

  return shader
}

function createModelViewer(canvas: CanvasNode, buffer: ArrayBuffer, onLabels: (labels: BuildingLabel[]) => void): ModelViewer {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: true, alpha: false })
  if (!gl) throw new Error('当前设备无法开启 WebGL')

  const { document, binaryChunk } = readGlb(buffer)
  const vertexShader = createShader(gl, gl.VERTEX_SHADER, `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec4 aColor;
    uniform mat4 uMvp;
    uniform mat4 uModel;
    varying vec4 vColor;
    varying float vLight;
    void main() {
      vec3 normal = normalize(mat3(uModel) * aNormal);
      vec3 lightDirection = normalize(vec3(-0.38, 0.82, 0.5));
      vLight = 0.56 + 0.44 * max(dot(normal, lightDirection), 0.0);
      vColor = aColor;
      gl_Position = uMvp * vec4(aPosition, 1.0);
    }
  `)
  const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, `
    precision mediump float;
    varying vec4 vColor;
    varying float vLight;
    void main() {
      gl_FragColor = vec4(vColor.rgb * vLight, vColor.a);
    }
  `)
  const program = gl.createProgram()
  if (!program) throw new Error('无法创建模型渲染程序')
  gl.attachShader(program, vertexShader)
  gl.attachShader(program, fragmentShader)
  gl.linkProgram(program)
  gl.deleteShader(vertexShader)
  gl.deleteShader(fragmentShader)

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program) || '模型渲染程序链接失败'
    gl.deleteProgram(program)
    throw new Error(message)
  }

  const attributes = {
    position: gl.getAttribLocation(program, 'aPosition'),
    normal: gl.getAttribLocation(program, 'aNormal'),
    color: gl.getAttribLocation(program, 'aColor')
  }
  const uniforms = {
    model: gl.getUniformLocation(program, 'uModel'),
    mvp: gl.getUniformLocation(program, 'uMvp')
  }
  if (attributes.position < 0 || attributes.normal < 0 || attributes.color < 0 || !uniforms.model || !uniforms.mvp) {
    throw new Error('模型渲染属性初始化失败')
  }

  const accessors = document.accessors
  const bufferViews = document.bufferViews
  const componentInfo: Record<number, { bytes: number; glType: number; arrayType: typeof Float32Array | typeof Uint8Array | typeof Int8Array | typeof Uint16Array | typeof Int16Array | typeof Uint32Array }> = {
    5120: { bytes: 1, glType: gl.BYTE, arrayType: Int8Array },
    5121: { bytes: 1, glType: gl.UNSIGNED_BYTE, arrayType: Uint8Array },
    5122: { bytes: 2, glType: gl.SHORT, arrayType: Int16Array },
    5123: { bytes: 2, glType: gl.UNSIGNED_SHORT, arrayType: Uint16Array },
    5125: { bytes: 4, glType: gl.UNSIGNED_INT, arrayType: Uint32Array },
    5126: { bytes: 4, glType: gl.FLOAT, arrayType: Float32Array }
  }
  const componentCounts: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }
  const items: Array<{
    position: { buffer: WebGLBuffer; size: number; count: number }
    normal: { buffer: WebGLBuffer; size: number }
    color: { buffer: WebGLBuffer; size: number; type: number; normalized: boolean }
  }> = []
  let minimum = [Infinity, Infinity, Infinity]
  let maximum = [-Infinity, -Infinity, -Infinity]
  const storedBuffers: WebGLBuffer[] = []

  const createAttribute = (accessorIndex: number, expectedComponents: number) => {
    const accessor = accessors[accessorIndex]
    const bufferView = accessor && bufferViews[accessor.bufferView]
    const info = accessor && componentInfo[accessor.componentType]
    const componentCount = accessor && componentCounts[accessor.type]
    if (!accessor || !bufferView || !info || componentCount !== expectedComponents || bufferView.byteStride) {
      throw new Error('模型顶点格式不受支持')
    }

    const start = (bufferView.byteOffset ?? 0) + (accessor.byteOffset ?? 0)
    const length = accessor.count * componentCount
    if (start + length * info.bytes > binaryChunk.byteLength || start % info.bytes !== 0) {
      throw new Error('模型顶点数据超出范围')
    }

    const data = new info.arrayType(binaryChunk.buffer as ArrayBuffer, binaryChunk.byteOffset + start, length)
    const attributeBuffer = gl.createBuffer()
    if (!attributeBuffer) throw new Error('无法创建模型顶点缓冲区')
    storedBuffers.push(attributeBuffer)
    gl.bindBuffer(gl.ARRAY_BUFFER, attributeBuffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)

    return {
      buffer: attributeBuffer,
      size: componentCount,
      count: accessor.count,
      type: info.glType,
      normalized: accessor.normalized === true
    }
  }

  document.meshes.forEach(mesh => {
    mesh.primitives.forEach(primitive => {
      if (primitive.mode !== undefined && primitive.mode !== 4) throw new Error('模型图元类型不受支持')
      const positionIndex = primitive.attributes.POSITION
      const normalIndex = primitive.attributes.NORMAL
      const colorIndex = primitive.attributes.COLOR_0
      if (positionIndex === undefined || normalIndex === undefined || colorIndex === undefined) {
        throw new Error('模型缺少顶点颜色或法线数据')
      }

      const position = createAttribute(positionIndex, 3)
      const normal = createAttribute(normalIndex, 3)
      const color = createAttribute(colorIndex, 4)
      if (normal.count !== position.count || color.count !== position.count) {
        throw new Error('模型顶点数据长度不一致')
      }

      const positionAccessor = accessors[positionIndex]
      if (positionAccessor.min && positionAccessor.max) {
        for (let axis = 0; axis < 3; axis++) {
          minimum[axis] = Math.min(minimum[axis], positionAccessor.min[axis])
          maximum[axis] = Math.max(maximum[axis], positionAccessor.max[axis])
        }
      }

      items.push({ position, normal, color })
    })
  })

  if (!items.length || minimum.some(value => !Number.isFinite(value))) {
    throw new Error('模型中没有可显示的几何数据')
  }

  const camera = createMapCamera(canvas.width, canvas.height, minimum, maximum)
  let frameId: number | undefined
  let destroyed = false
  let pendingFrames = 0
  let lastLabelSignature = ''

  const bindAttribute = (location: number, attribute: { buffer: WebGLBuffer; size: number; type?: number; normalized?: boolean }) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, attribute.buffer)
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, attribute.size, attribute.type ?? gl.FLOAT, attribute.normalized ?? false, 0, 0)
  }

  const draw = () => {
    if (destroyed) return
    const { mvp, labels } = camera.frame()
    gl.useProgram(program)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.enable(gl.DEPTH_TEST)
    gl.depthFunc(gl.LEQUAL)
    gl.disable(gl.CULL_FACE)
    gl.clearColor(0.98, 0.95, 0.84, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniformMatrix4fv(uniforms.model, false, camera.model)
    gl.uniformMatrix4fv(uniforms.mvp, false, mvp)

    items.forEach(item => {
      bindAttribute(attributes.position, item.position)
      bindAttribute(attributes.normal, item.normal)
      bindAttribute(attributes.color, item.color)
      gl.drawArrays(gl.TRIANGLES, 0, item.position.count)
    })
    gl.flush()

    // 只有标签位置实际变化时才更新视图层，避免无变化时反复 setData 导致画布被清空。
    const nextSignature = labels
      .map(label => `${label.name}:${Math.round(label.x)}:${Math.round(label.y)}`)
      .join('|')
    if (nextSignature !== lastLabelSignature) {
      lastLabelSignature = nextSignature
      onLabels(labels)
    }
  }

  const runFrame = () => {
    frameId = undefined
    if (destroyed || pendingFrames <= 0) return
    pendingFrames -= 1
    draw()
    // 标签更新后可能触发视图层重排，补一帧确保 WebGL 画布保持显示。
    if (pendingFrames > 0) scheduleFrame()
  }

  // 合并同一帧内的连续触摸事件，并在标签更新后再补绘一帧。
  const scheduleFrame = () => {
    if (frameId !== undefined || destroyed || pendingFrames <= 0) return
    if (canvas.requestAnimationFrame) frameId = canvas.requestAnimationFrame(runFrame)
    else runFrame()
  }

  const requestRender = () => {
    pendingFrames = 2
    scheduleFrame()
  }

  draw()
  pendingFrames = 1
  scheduleFrame()

  return {
    draw: requestRender,
    move: (from, to) => {
      camera.move(from, to)
      requestRender()
    },
    reset: () => {
      camera.reset()
      requestRender()
    },
    focus: name => {
      camera.focus(name)
      requestRender()
    },
    destroy: () => {
      destroyed = true
      pendingFrames = 0
      if (frameId !== undefined) canvas.cancelAnimationFrame?.(frameId)
      storedBuffers.forEach(buffer => gl.deleteBuffer(buffer))
      gl.deleteProgram(program)
    }
  }
}

function readTouch(touches: TouchPoint[], origin: { left: number; top: number }): ActiveTouch | null {
  if (!touches.length || touches.length > 2) return null
  const coordinates = (touch: TouchPoint) => {
    // 普通视图触摸使用 clientX/pageX，canvas 触摸使用相对画布的 x/y。
    const clientX = touch.clientX ?? touch.pageX
    const clientY = touch.clientY ?? touch.pageY
    if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
      return { x: (clientX as number) - origin.left, y: (clientY as number) - origin.top }
    }
    return { x: touch.x ?? NaN, y: touch.y ?? NaN }
  }
  const first = coordinates(touches[0])
  const second = touches.length === 2 ? coordinates(touches[1]) : first
  if (!hasFiniteValues([first.x, first.y, second.x, second.y])) return null
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    distance: Math.hypot(first.x - second.x, first.y - second.y),
    touchCount: touches.length
  }
}

export default function MapPage() {
  const [status, setStatus] = useState<ModelStatus>('loading')
  const [progress, setProgress] = useState(0)
  const [retryKey, setRetryKey] = useState(0)
  const [selectedCategory, setSelectedCategory] = useState('常用')
  const [selectedBuilding, setSelectedBuilding] = useState('')
  const [showLabels, setShowLabels] = useState(true)
  const [buildingLabels, setBuildingLabels] = useState<BuildingLabel[]>([])
  const modelViewerRef = useRef<ModelViewer | null>(null)
  const activeTouchRef = useRef<ActiveTouch | null>(null)

  const canvasOrigin = useRef({ left: 0, top: 0 })
  const [statusBarHeight] = useState(() => {
    try {
      return Taro.getWindowInfo().statusBarHeight ?? 20
    } catch {
      return 20
    }
  })

  useEffect(() => {
    let cancelled = false
    const requestTasks: Array<ReturnType<typeof Taro.request>> = []

    Taro.createSelectorQuery()
      .select('#campus-model-canvas')
      .fields({ node: true, size: true, rect: true }, result => {
        if (cancelled) return

        try {
          if (!result?.node) throw new Error('模型画布不可用')
          const canvas = result.node as CanvasNode
          const width = Math.round(Number(result.width))
          const height = Math.round(Number(result.height))
          if (!(width > 0 && height > 0)) throw new Error('模型画布尺寸不可用')
          canvasOrigin.current = { left: result.left ?? 0, top: result.top ?? 0 }
          canvas.width = width
          canvas.height = height
          const cachePath = `${Taro.env.USER_DATA_PATH}/jh-fz.glb`
          const loadModel = async () => {
            const cachedModel = await readModelCache(cachePath)
            if (cancelled) return
            if (cachedModel) {
              try {
                modelViewerRef.current = createModelViewer(canvas, cachedModel, setBuildingLabels)
                setProgress(100)
                setStatus('ready')
                return
              } catch {
                // 缓存文件无法解析时重新下载
              }
            }

            const headerTask = Taro.request<ArrayBuffer>({
              url: CAMPUS_MODEL_URL,
              method: 'GET',
              header: { Range: 'bytes=0-0' },
              responseType: 'arraybuffer',
              timeout: 120000
            })
            requestTasks.push(headerTask)
            const response = await headerTask
            if (cancelled) return
            if (response.statusCode !== 206 || !(response.data instanceof ArrayBuffer)) {
              throw new Error('模型服务器不支持分段请求')
            }

            const contentRange = Object.entries(response.header ?? {}).find(([key]) => key.toLowerCase() === 'content-range')?.[1]
            const totalSize = Number(String(contentRange ?? '').match(/\/(\d+)$/)?.[1])
            if (!Number.isFinite(totalSize) || totalSize < 20) throw new Error('无法读取模型文件大小')

            const chunkSize = 1024 * 1024
            const chunks = Array.from({ length: Math.ceil(totalSize / chunkSize) }, (_, index) => {
              const start = index * chunkSize
              return { start, end: Math.min(start + chunkSize, totalSize) - 1, data: null as ArrayBuffer | null }
            })
            const receivedByChunk = new Array(chunks.length).fill(0) as number[]
            const downloadChunk = (chunk: (typeof chunks)[number], index: number) => new Promise<void>((resolve, reject) => {
              const expectedBytes = chunk.end - chunk.start + 1
              const task = Taro.request<ArrayBuffer>({
                url: CAMPUS_MODEL_URL,
                method: 'GET',
                header: { Range: `bytes=${chunk.start}-${chunk.end}` },
                responseType: 'arraybuffer',
                timeout: 120000
              })
              requestTasks.push(task)
              task.onChunkReceived(event => {
                if (cancelled) return
                const chunkBytes = event.data instanceof ArrayBuffer ? event.data.byteLength : 0
                receivedByChunk[index] = Math.min(expectedBytes, receivedByChunk[index] + chunkBytes)
                const receivedBytes = receivedByChunk.reduce((sum, bytes) => sum + bytes, 0)
                if (Number.isFinite(receivedBytes) && totalSize > 0) {
                  const nextProgress = Math.floor(receivedBytes / totalSize * 100)
                  if (Number.isFinite(nextProgress)) setProgress(Math.max(0, Math.min(99, nextProgress)))
                }
              })
              task.then(result => {
                if (result.statusCode !== 206 || !(result.data instanceof ArrayBuffer) || result.data.byteLength !== expectedBytes) {
                  reject(new Error('模型分块请求失败'))
                  return
                }
                chunk.data = result.data
                receivedByChunk[index] = expectedBytes
                const receivedBytes = receivedByChunk.reduce((sum, bytes) => sum + bytes, 0)
                if (!cancelled) setProgress(Math.max(0, Math.min(99, Math.floor(receivedBytes / totalSize * 100))))
                resolve()
              }).catch(reject)
            })

            await Promise.all(chunks.map((chunk, index) => downloadChunk(chunk, index)))
            if (cancelled) return
            const modelBuffer = new Uint8Array(totalSize)
            chunks.forEach(chunk => {
              if (chunk.data) modelBuffer.set(new Uint8Array(chunk.data), chunk.start)
            })
            const completeBuffer = modelBuffer.buffer
            modelViewerRef.current = createModelViewer(canvas, completeBuffer, setBuildingLabels)
            await writeModelCache(cachePath, completeBuffer)
            if (cancelled) return
            setProgress(100)
            setStatus('ready')
          }
          void loadModel().catch(() => {
            if (!cancelled) setStatus('error')
          })
        } catch {
          if (!cancelled) setStatus('error')
        }
      })
      .exec()

    return () => {
      cancelled = true
      requestTasks.forEach(task => task.abort())
      modelViewerRef.current?.destroy()
      modelViewerRef.current = null
      activeTouchRef.current = null
    }
  }, [retryKey])

  useDidShow(() => {
    modelViewerRef.current?.draw()
  })

  const syncTouches = (event: MapTouchEvent) => {
    event.preventDefault?.()
    activeTouchRef.current = readTouch(event.touches ?? [], canvasOrigin.current)
  }

  const handleTouchMove = (event: MapTouchEvent) => {
    event.preventDefault?.()
    const previous = activeTouchRef.current
    const current = readTouch(event.touches ?? [], canvasOrigin.current)
    activeTouchRef.current = current
    if (previous && current) modelViewerRef.current?.move(previous, current)
  }

  const touchHandlers = {
    onTouchStart: syncTouches,
    onTouchMove: handleTouchMove,
    onTouchEnd: syncTouches,
    onTouchCancel: () => { activeTouchRef.current = null }
  }

  // 下载期间也可先选卡片，模型就绪后再定位。
  useEffect(() => {
    if (status === 'ready' && selectedBuilding) modelViewerRef.current?.focus(selectedBuilding)
  }, [status, selectedBuilding])

  const displayProgress = Number.isFinite(progress) ? Math.max(0, Math.min(100, Math.floor(progress))) : 0
  const visibleBuildings = buildingItems.filter(item => item.category === selectedCategory)
  const focusBuilding = (name: string) => {
    const building = buildingItems.find(item => item.name === name)
    if (!building) return
    setSelectedBuilding(name)
    setSelectedCategory(building.category)
    if (name === selectedBuilding) modelViewerRef.current?.focus(name)
  }

  return (
    <View className='campus-model-page'>
      <View className='model-header' style={{ paddingTop: `${statusBarHeight + 8}px` }}>
        <View className='model-back' onClick={() => Taro.navigateBack()}>
          <MaterialIcons name='chevron-left' size={27} color='#29483d' />
        </View>
        <Text className='model-title'>江航校园</Text>
        <View className='model-actions'>
          <View
            className={`model-action ${showLabels ? 'model-action-active' : ''}`}
            onClick={() => setShowLabels(visible => !visible)}
          >
            <MaterialIcons
              name={showLabels ? 'visibility' : 'visibility-off'}
              size={16}
              color={showLabels ? '#2f6654' : '#85785b'}
            />
            <Text>名称</Text>
          </View>
          <View className='model-action' onClick={() => {
            setSelectedBuilding('')
            modelViewerRef.current?.reset()
          }}>
            <MaterialIcons name='zoom-out-map' size={16} color='#2f6654' />
            <Text>全景</Text>
          </View>
        </View>
      </View>
      <View className='model-viewer' catchMove>
        <Canvas
          id='campus-model-canvas'
          type='webgl'
          className='model-canvas'
          disableScroll
          {...touchHandlers}
        />
        {status === 'ready' && showLabels && layoutLabels(buildingLabels, selectedBuilding, selectedCategory).map(label => (
          <View
            key={label.name}
            className={`building-map-label ${selectedBuilding === label.name ? 'building-map-label-selected' : ''}`}
            style={{
              left: `${Math.round(label.x - label.width / 2)}px`,
              top: `${Math.round(label.y - label.height * 0.8)}px`
            }}
            {...touchHandlers}
            onClick={() => focusBuilding(label.name)}
          >
            {label.name}
          </View>
        ))}
        {status !== 'ready' && (
          <View className='model-loading'>
            <View className='model-loading-title'>
              {status === 'loading' ? '正在加载校园模型' : '模型加载失败'}
            </View>
            {status === 'loading' && (
              <View className='model-progress'>
                <View className='model-progress-track'>
                  <View className='model-progress-fill' style={{ width: `${displayProgress}%` }} />
                </View>
                <View className='model-progress-text'>{displayProgress}%</View>
              </View>
            )}
            {status === 'error' && (
              <View className='model-retry' onClick={() => {
                setStatus('loading')
                setProgress(0)
                setRetryKey(value => value + 1)
              }}>
                重新加载
              </View>
            )}
          </View>
        )}
      </View>
      <View className='building-panel'>
        <View className='building-categories'>
          {buildingCategories.map(category => (
            <View
              key={category}
              className={`building-category ${selectedCategory === category ? 'building-category-active' : ''}`}
              onClick={() => setSelectedCategory(category)}
            >
              <Text>{category}</Text>
            </View>
          ))}
        </View>
        <View className='building-grid-scroll'>
          <View className='building-grid'>
            {visibleBuildings.map(building => (
              <View
                key={building.name}
                className={`building-card ${selectedBuilding === building.name ? 'building-card-selected' : ''}`}
                onClick={() => focusBuilding(building.name)}
              >
                <Text className='building-name'>{building.name}</Text>
                <Text className='building-subtitle'>{building.subtitle}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  )
}
