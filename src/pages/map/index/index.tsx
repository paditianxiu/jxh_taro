import { Image, Text, View } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useEffect, useRef, useState } from 'react'
import { MaterialIcons } from 'taro-icons'
import './index.css'

// 瓦片按 {level}/{x}/{y}.webp 目录存放到服务器。
const TILE_SERVER_BASE = 'https://school.paditianxiu.cn/public/map-tiles'
const TILE_SIZE = 512
const MAP_ASPECT = 3894 / 2900
const MIN_ZOOM = 1
const MAX_ZOOM = 4
const FIT_GAP = 12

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
}

type Viewport = { width: number; height: number; left: number; top: number }

type MapView = {
  zoom: number
  offsetX: number
  offsetY: number
}

type TileDimensions = {
  mapWidth: number
  mapHeight: number
  columns: number
  rows: number
}

type BuildingItem = {
  name: string
  subtitle: string
  category: string
  mapX: number
  mapY: number
}

type BuildingLabel = {
  name: string
  category: string
  x: number
  y: number
  width: number
  height: number
}

// 坐标由地图俯视图统一投影换算得到，左上角为原点。
const buildingItems: BuildingItem[] = [
  { name: '图书馆', subtitle: '阅读与学习', category: '常用', mapX: 0.4216, mapY: 0.476 },
  { name: '正大门', subtitle: '校园入口', category: '常用', mapX: 0.1705, mapY: 0.5018 },
  { name: '第一食堂', subtitle: '学生餐厅', category: '生活', mapX: 0.3278, mapY: 0.2122 },
  { name: '第二食堂', subtitle: '学生餐厅', category: '生活', mapX: 0.2849, mapY: 0.7979 },
  { name: '航空制造学院', subtitle: '学院楼', category: '教学', mapX: 0.1597, mapY: 0.282 },
  { name: '航空维修学院', subtitle: '学院楼', category: '教学', mapX: 0.1801, mapY: 0.3557 },
  { name: '1号公共教学楼', subtitle: '教学楼', category: '教学', mapX: 0.2079, mapY: 0.4307 },
  { name: '2号公共教学楼', subtitle: '教学楼', category: '教学', mapX: 0.192, mapY: 0.3905 },
  { name: '3号公共教学楼', subtitle: '教学楼', category: '教学', mapX: 0.2917, mapY: 0.3903 },
  { name: '1号理实教学中心', subtitle: '教学楼', category: '教学', mapX: 0.3564, mapY: 0.616 },
  { name: '2号理实教学中心', subtitle: '教学楼', category: '教学', mapX: 0.3452, mapY: 0.5707 },
  { name: '3号理实教学中心', subtitle: '教学楼', category: '教学', mapX: 0.4825, mapY: 0.6073 },
  { name: '行政办公楼', subtitle: '行政办公', category: '常用', mapX: 0.2719, mapY: 0.6671 },
  { name: '学生事务中心', subtitle: '学生服务', category: '常用', mapX: 0.5127, mapY: 0.5556 },
  { name: '1号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.1328, mapY: 0.2348 },
  { name: '2号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.2354, mapY: 0.2181 },
  { name: '3号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.1202, mapY: 0.1834 },
  { name: '4号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.2237, mapY: 0.1649 },
  { name: '5号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.3113, mapY: 0.1592 },
  { name: '6号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.1105, mapY: 0.1469 },
  { name: '7号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.198, mapY: 0.1415 },
  { name: '8号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.3964, mapY: 0.7925 },
  { name: '9号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.3917, mapY: 0.7425 },
  { name: '10号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.2738, mapY: 0.7506 },
  { name: '11号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.2771, mapY: 0.715 },
  { name: '12号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.6053, mapY: 0.603 },
  { name: '13号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.6018, mapY: 0.5705 },
  { name: '14号学生宿舍', subtitle: '学生宿舍', category: '住宿', mapX: 0.6462, mapY: 0.5384 },
  { name: '蓝天体育场', subtitle: '运动场地', category: '运动', mapX: 0.4694, mapY: 0.1847 },
  { name: '红星体育场', subtitle: '运动场地', category: '运动', mapX: 0.4404, mapY: 0.8953 },
  { name: '红星体育馆', subtitle: '体育馆', category: '运动', mapX: 0.3263, mapY: 0.8705 },
  { name: '射击馆', subtitle: '运动场馆', category: '运动', mapX: 0.8678, mapY: 0.3191 },
  { name: '蓝天剧院', subtitle: '文化场馆', category: '常用', mapX: 0.464, mapY: 0.2454 },
  { name: '学术交流中心', subtitle: '交流活动', category: '常用', mapX: 0.6308, mapY: 0.8044 }
]

const buildingCategories = ['常用', '教学', '住宿', '生活', '运动']

function getTileUrl(level: number, x: number, y: number) {
  return `${TILE_SERVER_BASE}/${level}/${x}/${y}.webp`
}

function getTileDimensions(level: number): TileDimensions {
  const mapWidth = TILE_SIZE * 2 ** level
  const mapHeight = mapWidth * MAP_ASPECT
  return {
    mapWidth,
    mapHeight,
    columns: 2 ** level,
    rows: Math.ceil(mapHeight / TILE_SIZE)
  }
}

function getFitWidth(viewport: Viewport) {
  if (!(viewport.width > 0 && viewport.height > 0)) return 0
  return Math.max(0, Math.min(viewport.width - FIT_GAP, (viewport.height - FIT_GAP) / MAP_ASPECT))
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value))
}

function clampView(view: MapView, viewport: Viewport): MapView {
  const zoom = clamp(view.zoom, MIN_ZOOM, MAX_ZOOM)
  const fitWidth = getFitWidth(viewport)
  if (!(fitWidth > 0)) return { ...view, zoom }
  const displayWidth = fitWidth * zoom
  const displayHeight = displayWidth * MAP_ASPECT
  const maxOffsetX = Math.max(0, (displayWidth - viewport.width) / 2)
  const maxOffsetY = Math.max(0, (displayHeight - viewport.height) / 2)
  return {
    zoom,
    offsetX: clamp(view.offsetX, -maxOffsetX, maxOffsetX),
    offsetY: clamp(view.offsetY, -maxOffsetY, maxOffsetY)
  }
}

function getVisibleTiles(
  level: number,
  dimensions: TileDimensions,
  originX: number,
  originY: number,
  scale: number,
  viewport: Viewport
) {
  if (!(scale > 0)) return []
  const startX = Math.max(0, Math.floor((0 - originX) / scale / TILE_SIZE))
  const endX = Math.min(dimensions.columns - 1, Math.floor((viewport.width - 1 - originX) / scale / TILE_SIZE))
  const startY = Math.max(0, Math.floor((0 - originY) / scale / TILE_SIZE))
  const endY = Math.min(dimensions.rows - 1, Math.floor((viewport.height - 1 - originY) / scale / TILE_SIZE))
  if (startX > endX || startY > endY) return []
  const tiles: Array<{ x: number; y: number }> = []
  for (let y = startY; y <= endY; y += 1) {
    for (let x = startX; x <= endX; x += 1) tiles.push({ x, y })
  }
  return tiles
}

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

function readTouch(touches: TouchPoint[], origin: { left: number; top: number }): ActiveTouch | null {
  if (!touches.length || touches.length > 2) return null
  const coordinates = (touch: TouchPoint) => {
    const clientX = touch.clientX ?? touch.pageX
    const clientY = touch.clientY ?? touch.pageY
    if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
      return { x: (clientX as number) - origin.left, y: (clientY as number) - origin.top }
    }
    return { x: touch.x ?? NaN, y: touch.y ?? NaN }
  }
  const first = coordinates(touches[0])
  const second = touches.length === 2 ? coordinates(touches[1]) : first
  if (![first.x, first.y, second.x, second.y].every(Number.isFinite)) return null
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    distance: Math.hypot(first.x - second.x, first.y - second.y),
    touchCount: touches.length
  }
}

export default function MapPage() {
  const [selectedCategory, setSelectedCategory] = useState('常用')
  const [selectedBuilding, setSelectedBuilding] = useState('')
  const [showLabels, setShowLabels] = useState(true)
  const [viewport, setViewport] = useState<Viewport>({ width: 0, height: 0, left: 0, top: 0 })
  const [view, setView] = useState<MapView>({ zoom: MIN_ZOOM, offsetX: 0, offsetY: 0 })
  const viewportRef = useRef<Viewport>({ width: 0, height: 0, left: 0, top: 0 })
  const viewRef = useRef<MapView>({ zoom: MIN_ZOOM, offsetX: 0, offsetY: 0 })
  const activeTouchRef = useRef<ActiveTouch | null>(null)

  const [statusBarHeight] = useState(() => {
    try {
      return Taro.getWindowInfo().statusBarHeight ?? 20
    } catch {
      return 20
    }
  })

  const applyView = (next: MapView) => {
    const clamped = clampView(next, viewportRef.current)
    viewRef.current = clamped
    setView(clamped)
  }

  const measureViewport = () => {
    Taro.createSelectorQuery()
      .select('#campus-tile-viewport')
      .boundingClientRect(result => {
        const rect = Array.isArray(result) ? result[0] : result
        if (!rect) return
        const width = Number(rect.width)
        const height = Number(rect.height)
        if (!(width > 0 && height > 0)) return
        const nextViewport: Viewport = {
          width,
          height,
          left: Number(rect.left ?? 0),
          top: Number(rect.top ?? 0)
        }
        viewportRef.current = nextViewport
        setViewport(nextViewport)
        applyView(viewRef.current)
      })
      .exec()
  }

  useEffect(() => {
    measureViewport()
  }, [])

  useDidShow(() => {
    measureViewport()
  })

  const syncTouches = (event: MapTouchEvent) => {
    event.preventDefault?.()
    activeTouchRef.current = readTouch(event.touches ?? [], viewportRef.current)
  }

  const handleTouchMove = (event: MapTouchEvent) => {
    event.preventDefault?.()
    const previous = activeTouchRef.current
    const current = readTouch(event.touches ?? [], viewportRef.current)
    activeTouchRef.current = current
    if (!previous || !current || previous.touchCount !== current.touchCount) return
    const currentViewport = viewportRef.current
    if (!(currentViewport.width > 0 && currentViewport.height > 0)) return
    const currentView = viewRef.current
    let nextZoom = currentView.zoom
    if (current.touchCount === 2 && previous.distance > 0 && current.distance > 0) {
      nextZoom = clamp(currentView.zoom * current.distance / previous.distance, MIN_ZOOM, MAX_ZOOM)
    }
    const ratio = nextZoom / currentView.zoom
    const nextOffsetX = current.x - currentViewport.width / 2 -
      (previous.x - currentViewport.width / 2 - currentView.offsetX) * ratio
    const nextOffsetY = current.y - currentViewport.height / 2 -
      (previous.y - currentViewport.height / 2 - currentView.offsetY) * ratio
    if (![nextZoom, nextOffsetX, nextOffsetY].every(Number.isFinite)) return
    applyView({ zoom: nextZoom, offsetX: nextOffsetX, offsetY: nextOffsetY })
  }

  const touchHandlers = {
    onTouchStart: syncTouches,
    onTouchMove: handleTouchMove,
    onTouchEnd: (event: MapTouchEvent) => {
      activeTouchRef.current = readTouch(event.touches ?? [], viewportRef.current)
    },
    onTouchCancel: () => { activeTouchRef.current = null }
  }

  const fitWidth = getFitWidth(viewport)
  const hasViewport = viewport.width > 0 && viewport.height > 0 && fitWidth > 0
  const displayWidth = fitWidth * view.zoom
  const displayHeight = displayWidth * MAP_ASPECT
  const originX = viewport.width / 2 + view.offsetX - displayWidth / 2
  const originY = viewport.height / 2 + view.offsetY - displayHeight / 2
  const tileLevel = displayWidth >= 640 ? 2 : 1
  const tileDimensions = getTileDimensions(tileLevel)
  const tileScale = hasViewport ? displayWidth / tileDimensions.mapWidth : 0
  const visibleTiles = hasViewport
    ? getVisibleTiles(tileLevel, tileDimensions, originX, originY, tileScale, viewport)
    : []

  const labelUnit = viewport.width / 706
  const buildingLabels: BuildingLabel[] = hasViewport
    ? buildingItems.map(item => {
      const textWidth = Array.from(item.name).reduce((sum, char) => sum + (char.charCodeAt(0) > 255 ? 21 : 13), 0)
      return {
        name: item.name,
        category: item.category,
        x: originX + item.mapX * displayWidth,
        y: originY + item.mapY * displayHeight,
        width: (textWidth + 24) * labelUnit,
        height: 39 * labelUnit
      }
    }).filter(label =>
      label.x + label.width / 2 >= 0 &&
      label.x - label.width / 2 <= viewport.width &&
      label.y >= 0 &&
      label.y <= viewport.height + label.height
    )
    : []
  const visibleLabels = showLabels
    ? layoutLabels(buildingLabels, selectedBuilding, selectedCategory)
    : []

  const visibleBuildings = buildingItems.filter(item => item.category === selectedCategory)

  const focusBuilding = (name: string) => {
    const building = buildingItems.find(item => item.name === name)
    if (!building) return
    setSelectedBuilding(name)
    setSelectedCategory(building.category)
    const currentViewport = viewportRef.current
    const nextFitWidth = getFitWidth(currentViewport)
    if (!(nextFitWidth > 0)) return
    const nextZoom = Math.max(viewRef.current.zoom, 2)
    const nextDisplayWidth = nextFitWidth * nextZoom
    const nextDisplayHeight = nextDisplayWidth * MAP_ASPECT
    applyView({
      zoom: nextZoom,
      offsetX: -(building.mapX - 0.5) * nextDisplayWidth,
      offsetY: -(building.mapY - 0.5) * nextDisplayHeight
    })
  }

  const resetView = () => {
    setSelectedBuilding('')
    applyView({ zoom: MIN_ZOOM, offsetX: 0, offsetY: 0 })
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
          <View className='model-action' onClick={resetView}>
            <MaterialIcons name='zoom-out-map' size={16} color='#2f6654' />
            <Text>全景</Text>
          </View>
        </View>
      </View>
      <View id='campus-tile-viewport' className='model-viewer' catchMove {...touchHandlers}>
        {hasViewport && (
          <View
            className='tile-map'
            style={{
              width: `${tileDimensions.mapWidth}px`,
              height: `${tileDimensions.mapHeight}px`,
              transform: `translate3d(${originX}px, ${originY}px, 0) scale(${tileScale})`
            }}
          >
            {visibleTiles.map(tile => {
              const src = getTileUrl(tileLevel, tile.x, tile.y)
              return src ? (
                <Image
                  key={`${tileLevel}/${tile.x}/${tile.y}`}
                  className='tile-image'
                  src={src}
                  mode='scaleToFill'
                  style={{
                    left: `${tile.x * TILE_SIZE}px`,
                    top: `${tile.y * TILE_SIZE}px`,
                    width: `${TILE_SIZE}px`,
                    height: `${TILE_SIZE}px`
                  }}
                />
              ) : null
            })}
          </View>
        )}
        {visibleLabels.map(label => (
          <View
            key={label.name}
            className={`building-map-label ${selectedBuilding === label.name ? 'building-map-label-selected' : ''}`}
            style={{
              left: `${Math.round(label.x - label.width / 2)}px`,
              top: `${Math.round(label.y - label.height * 0.8)}px`
            }}
            onClick={() => focusBuilding(label.name)}
          >
            {label.name}
          </View>
        ))}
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
