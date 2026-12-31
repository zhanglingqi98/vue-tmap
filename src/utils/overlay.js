import { toLatLng, toLatLngPath, toOffset } from './coord'
import { withOpacity } from './color'

const MARKER_GEOMETRY_ID = 'vtmap-marker'
const POLYGON_GEOMETRY_ID = 'vtmap-polygon'
const POLYGON_STYLE_ID = 'vtmap-polygon-style'
const MARKER_STYLE_ID = 'vtmap-marker-style'

/**
 * 规范化地图初始化参数，把业务侧常用字段转成腾讯地图 MapOptions。
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @param {object} options 原始地图参数
 * @returns {object} 可直接传给 TMap.Map 的参数
 */
export function normalizeMapOptions(TMap, options = {}) {
	const nextOptions = Object.assign({}, options)

	// 1. 中心点统一转成 LatLng
	if (nextOptions.center) {
		nextOptions.center = toLatLng(TMap, nextOptions.center)
	}

	// 2. 按公路 / 水路模式生成底图和样式，并去掉 SDK 不识别的字段。水路样式会在地图创建后再单独应用
	if (!nextOptions.baseMap) {
		nextOptions.baseMap = getBaseMapByMode(nextOptions.mapMode || 'road')
	}
	if (nextOptions.mapMode && !nextOptions.mapStyleId) {
		nextOptions.mapStyleId = getMapStyleIdByMode(nextOptions.mapMode)
	}
	delete nextOptions.mapMode

	return nextOptions
}

/**
 * 按地图模式返回腾讯地图底图配置。
 * 公路模式显示矢量路网，作为路线图；水路模式保留矢量底面，不显示道路文字和道路箭头。
 * @param {string} mapMode 地图模式，road 为公路，water 为水路
 * @returns {object} VectorBaseMap（矢量底图）配置
 */
export function getBaseMapByMode(mapMode) {
	// 1. 水路模式保留底面和 POI，去掉道路文字与道路箭头
	if (mapMode === 'water') {
		return {
			type: 'vector',
			features: ['base', 'point']
		}
	}

	// 2. 公路模式显示道路、道路文字和道路箭头，作为路线图
	return {
		type: 'vector',
		features: ['base', 'label', 'arrow', 'point']
	}
}

/**
 * 按地图模式返回内置矢量样式。
 * 公路模式使用默认样式突出路线；水路模式使用浅色样式弱化道路。
 * @param {string} mapMode 地图模式，road 为公路，water 为水路
 * @returns {string} 腾讯地图内置样式 ID
 */
export function getMapStyleIdByMode(mapMode) {
	// 1. 水路模式使用浅色样式
	if (mapMode === 'water') return 'LIGHT'

	// 2. 公路模式使用默认样式
	return 'DEFAULT'
}

const LIGHT_STYLE_ID = 2
const WATER_STYLE_META_URL =
	'https://vectorsdk.map.qq.com/fileupdate/jsapi/style?autoup=1&id=' +
	LIGHT_STYLE_ID +
	'&version=-1'
// 水面、海域填充色，使用明确的蓝色
const WATER_FILL_COLOR = '#3D9BE9'
// 水系岸线颜色，比填充色略深，便于分辨河道边界
const WATER_LINE_COLOR = '#2B86D1'

let waterStylePromise = null

/**
 * 把十六进制颜色转成腾讯地图样式使用的 ABGR（蓝绿红透明度）整数。
 * @param {string} hex 颜色值，支持 #RGB、#RRGGBB
 * @param {number} alpha 透明度，取值 0~255，默认不透明
 * @returns {number} 有符号 32 位颜色整数
 */
function hexToAbgrInt(hex, alpha = 255) {
	// 1. 规范化十六进制文本
	let value = String(hex || '').replace('#', '')
	if (value.length === 3) {
		value = value
			.split('')
			.map(item => item + item)
			.join('')
	}

	// 2. 拆出 RGB 通道
	const r = parseInt(value.slice(0, 2), 16) || 0
	const g = parseInt(value.slice(2, 4), 16) || 0
	const b = parseInt(value.slice(4, 6), 16) || 0

	// 3. 按 ABGR 打包，并转成样式 JSON 使用的有符号整数
	const packed =
		((alpha & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)
	return packed | 0
}

/**
 * 判断是否为水面或海域面样式。
 * @param {string} styleName 样式名称
 * @returns {boolean} 是否为水系面
 */
function isWaterRegionStyle(styleName) {
	return /^(water|water_0|seaarea)$/.test(styleName || '')
}

/**
 * 判断是否为水系岸线样式。
 * @param {string} styleName 样式名称
 * @returns {boolean} 是否为水系线
 */
function isWaterLineStyle(styleName) {
	return /water/.test(styleName || '')
}

/**
 * 把水面、海域填充改成蓝色。
 * @param {object} regionStyles 面样式集合
 */
function paintWaterRegionStyles(regionStyles) {
	const fillColor = hexToAbgrInt(WATER_FILL_COLOR)

	Object.keys(regionStyles || {}).forEach(key => {
		;(regionStyles[key] || []).forEach(item => {
			// 1. 只改水系面，陆地、绿地、建筑保持原色
			if (!isWaterRegionStyle(item.stylename)) return

			// 2. 填充和边线都改成蓝色，避免岸边残留旧色
			item.color_fill = fillColor
			item.color_side = fillColor
		})
	})
}

/**
 * 把水系岸线改成配套蓝色。
 * @param {object} lineStyles 线样式集合
 */
function paintWaterLineStyles(lineStyles) {
	const lineColor = hexToAbgrInt(WATER_LINE_COLOR)

	Object.keys(lineStyles || {}).forEach(key => {
		;(lineStyles[key] || []).forEach(item => {
			// 1. 只改水系线，行政边界保持原色
			if (!isWaterLineStyle(item.stylename)) return

			item.color_fill = lineColor
			if (item.color_side != null) {
				item.color_side = lineColor
			}
		})
	})
}

/**
 * 判断水路模式是否需要保留这条线。
 * 仅保留行政边界和水系线，道路、铁路、地铁等线路全部隐藏。
 * @param {string} styleName 样式名称
 * @returns {boolean} 是否保留
 */
function shouldKeepWaterLine(styleName) {
	return /guojie|shengjie|hongkongline|southline|water/.test(styleName || '')
}

/**
 * 判断水路模式是否需要隐藏该文字或图标。
 * @param {string} styleName 样式名称
 * @returns {boolean} 是否隐藏
 */
function shouldHideWaterLabel(styleName) {
	return /road|railway|subway|highway/.test(styleName || '')
}

/**
 * 把一组样式里的道路线宽和边线宽清零，达到隐藏效果。
 * @param {object} lineStyles 线样式集合
 */
function hideWaterLineStyles(lineStyles) {
	Object.keys(lineStyles || {}).forEach(key => {
		;(lineStyles[key] || []).forEach(item => {
			// 1. 行政边界和水系线继续显示
			if (shouldKeepWaterLine(item.stylename)) return

			// 2. 其余线路把宽度清零
			item.width = 0
			item.sidewidth = 0
			item.has_side = 0
		})
	})
}

/**
 * 隐藏水路模式中的道路、铁路、地铁文字。
 * @param {object} labelStyles 文字样式集合
 */
function hideWaterLabelStyles(labelStyles) {
	Object.keys(labelStyles || {}).forEach(key => {
		;(labelStyles[key] || []).forEach(item => {
			if (!shouldHideWaterLabel(item.stylename)) return

			item.font_size = 0
			item.effect_size = 0
		})
	})
}

/**
 * 隐藏水路模式中的地铁站等交通图标。
 * @param {object} pointStyles 点样式集合
 */
function hideWaterPointStyles(pointStyles) {
	Object.keys(pointStyles || {}).forEach(key => {
		;(pointStyles[key] || []).forEach(item => {
			if (!shouldHideWaterLabel(item.stylename)) return

			item.minScaleVal = 99
			item.maxScaleVal = 0
		})
	})
}

/**
 * 拉取腾讯地图 LIGHT（浅色）样式，并改造成水路底图样式。
 * 结果会缓存，避免每张水路地图都重复请求。
 * @returns {Promise<object>} 可直接交给 setMapStyleConfig 的样式对象
 */
function loadWaterMapStyle() {
	if (waterStylePromise) return waterStylePromise

	waterStylePromise = (async () => {
		// 1. 先取当前 LIGHT 样式文件地址
		const metaResponse = await fetch(WATER_STYLE_META_URL)
		const meta = await metaResponse.json()
		if (!meta || !meta.url) {
			throw new Error('未获取到水路地图样式地址')
		}

		// 2. 下载样式 JSON
		const styleResponse = await fetch(meta.url)
		const styleJson = await styleResponse.json()
		const style = JSON.parse(JSON.stringify(styleJson.data || styleJson))

		// 3. 把水面、海域和水系岸线改成蓝色
		paintWaterRegionStyles(style.regionStyles)
		paintWaterLineStyles(style.lineStyles)

		// 4. 去掉道路线和交通标注，只保留底面、水系和地名
		hideWaterLineStyles(style.lineStyles)
		hideWaterLabelStyles(style.labelStyles)
		hideWaterPointStyles(style.pointStyles)

		return style
	})().catch(error => {
		waterStylePromise = null
		throw error
	})

	return waterStylePromise
}

/**
 * 等待地图当前样式加载完成。
 * 初始样式尚未结束时立刻切换，会触发 SDK 的 aborted 中断错误。
 * @param {object} tMap 腾讯地图实例
 * @returns {Promise<void>}
 */
async function waitForMapStyleReady(tMap) {
	const stylePromise = tMap.layerResource && tMap.layerResource._stylePromise

	// 1. 没有进行中的样式任务时直接返回
	if (!stylePromise) return

	try {
		// 2. 等待当前样式加载结束
		await stylePromise
	} catch (error) {
		// 3. 样式被后续切换中断时忽略，避免打断地图初始化
	}
}

/**
 * 按地图模式应用底图样式。
 * 水路模式会隐藏冗余线路，公路模式恢复默认路线图。
 * @param {object} tMap 腾讯地图实例
 * @param {string} mapMode 地图模式，road 为公路，water 为水路
 * @returns {Promise<void>}
 */
export async function applyMapModeStyle(tMap, mapMode) {
	if (!tMap) return

	// 1. 先等初始样式加载完成，再切换目标样式
	await waitForMapStyleReady(tMap)

	// 2. 公路模式恢复默认样式
	if (mapMode !== 'water') {
		tMap.setMapStyleId(getMapStyleIdByMode(mapMode || 'road'))
		return
	}

	try {
		// 3. 水路模式加载并应用去线路后的浅色样式
		const style = await loadWaterMapStyle()
		if (typeof tMap.setMapStyleConfig === 'function') {
			tMap.setMapStyleConfig({ style })
			return
		}
	} catch (error) {
		console.error('水路地图样式加载失败:', error)
	}

	// 4. 自定义样式失败时回退到内置浅色样式
	tMap.setMapStyleId('LIGHT')
}

/**
 * 根据锚点名称计算 DOM 覆盖物的像素偏移。
 * @param {string} anchor 锚点名称，例如 center、bottom-center
 * @param {number} width DOM 宽度
 * @param {number} height DOM 高度
 * @returns {{ x: number, y: number }} 需要减去的偏移量
 */
export function getAnchorOffset(anchor, width, height) {
	const anchorName = anchor || 'bottom-center'

	// 1. 按锚点名称拆出水平和垂直方向
	const anchorMap = {
		'top-left': { x: 0, y: 0 },
		'top-center': { x: width / 2, y: 0 },
		'top-right': { x: width, y: 0 },
		'middle-left': { x: 0, y: height / 2 },
		center: { x: width / 2, y: height / 2 },
		'middle-right': { x: width, y: height / 2 },
		'bottom-left': { x: 0, y: height },
		'bottom-center': { x: width / 2, y: height },
		'bottom-right': { x: width, y: height }
	}

	return anchorMap[anchorName] || anchorMap.center
}

/**
 * 创建自定义 DOM 标记覆盖物类。
 * 必须在腾讯地图 SDK 加载完成后调用，因为需要继承 TMap.DOMOverlay。
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @returns {Function} DOM 标记覆盖物构造函数
 */
export function createDomMarkerClass(TMap) {
	/**
	 * 自定义 DOM 标记，用于承载 Vue 插槽内容。
	 */
	class DomMarker extends TMap.DOMOverlay {
		/**
		 * 初始化覆盖物内部状态。
		 * @param {object} options 构造参数
		 */
		onInit(options) {
			// 1. 保存位置、内容、锚点和偏移
			this.position = options.position
			this.content = options.content
			this.anchor = options.anchor || 'center'
			this.offset = toOffset(options.offset)
			this.zIndex = options.zIndex
			this.visible = options.visible !== false
			this.cursor = options.cursor || 'pointer'
		}

		/**
		 * 创建覆盖物 DOM 节点。
		 * @returns {HTMLElement} 覆盖物根节点
		 */
		createDOM() {
			// 1. 创建容器并挂上业务内容
			const container = document.createElement('div')
			container.className = 'v-tmap-dom-marker'
			container.style.cssText =
				'position:absolute;top:0;left:0;will-change:transform;'

			if (this.content) {
				container.appendChild(this.content)
			}

			// 2. 应用初始可见性和层级
			this.applyDomState(container)

			return container
		}

		/**
		 * 地图平移或缩放后，把经纬度同步成容器像素坐标。
		 */
		updateDOM() {
			// 1. 地图或节点尚未就绪时跳过
			if (!this.map || !this.dom || !this.position) return

			// 2. 经纬度转容器像素坐标
			const pixel = this.map.projectToContainer(this.position)
			const width = this.dom.clientWidth
			const height = this.dom.clientHeight
			const anchorOffset = getAnchorOffset(this.anchor, width, height)
			const left = pixel.getX() - anchorOffset.x + this.offset.x
			const top = pixel.getY() - anchorOffset.y + this.offset.y

			this.dom.style.transform = `translate3d(${left}px, ${top}px, 0)`
		}

		/**
		 * 销毁时释放业务 DOM，避免节点残留。
		 */
		onDestroy() {
			// 1. 仅清理内部引用，真实节点交由 Vue 组件回收
			this.content = null
		}

		/**
		 * 把可见性、层级和鼠标样式写到 DOM 上。
		 * @param {HTMLElement} target 目标节点，默认使用当前覆盖物节点
		 */
		applyDomState(target) {
			const el = target || this.dom
			if (!el) return

			el.style.display = this.visible ? '' : 'none'
			el.style.cursor = this.cursor
			if (this.zIndex != null) {
				el.style.zIndex = this.zIndex
			}
		}

		/**
		 * 更新标记坐标并立即刷新 DOM 位置。
		 * @param {object} position LatLng 坐标
		 */
		setPosition(position) {
			this.position = position
			this.updateDOM()
		}

		/**
		 * 更新锚点并刷新 DOM 位置。
		 * @param {string} anchor 锚点名称
		 */
		setAnchor(anchor) {
			this.anchor = anchor || 'center'
			this.updateDOM()
		}

		/**
		 * 更新像素偏移并刷新 DOM 位置。
		 * @param {Array|object} offset 偏移量
		 */
		setOffset(offset) {
			this.offset = toOffset(offset)
			this.updateDOM()
		}

		/**
		 * 更新覆盖物内容节点。
		 * @param {HTMLElement} content 新的内容节点
		 */
		setContent(content) {
			this.content = content
			if (!this.dom) return

			// 1. 清空旧内容后挂上新节点
			this.dom.innerHTML = ''
			if (content) {
				this.dom.appendChild(content)
			}
			this.updateDOM()
		}

		/**
		 * 设置覆盖物是否可见。
		 * @param {boolean} visible 是否可见
		 */
		setVisible(visible) {
			this.visible = !!visible
			this.applyDomState()
		}

		/**
		 * 设置覆盖物层级。
		 * @param {number} zIndex 层级
		 */
		setzIndex(zIndex) {
			this.zIndex = zIndex
			this.applyDomState()
		}

		/**
		 * 设置鼠标样式。
		 * @param {string} cursor CSS cursor 值
		 */
		setCursor(cursor) {
			this.cursor = cursor || 'pointer'
			this.applyDomState()
		}
	}

	return DomMarker
}

/**
 * 根据组件属性创建 MultiMarker 图层。
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @param {object} attrs 组件透传属性
 * @returns {object} MultiMarker 实例
 */
export function createMultiMarker(TMap, attrs = {}) {
	const position = toLatLng(TMap, attrs.position)
	const styleOptions = {
		width: 25,
		height: 35
	}

	// 1. 透传图标、尺寸、锚点和旋转等样式
	if (attrs.icon) {
		styleOptions.src =
			typeof attrs.icon === 'string' ? attrs.icon : attrs.icon.src
	}
	if (attrs.width) styleOptions.width = Number(attrs.width)
	if (attrs.height) styleOptions.height = Number(attrs.height)
	if (attrs.angle != null) styleOptions.rotate = Number(attrs.angle)
	if (attrs.anchor && typeof attrs.anchor === 'object') {
		styleOptions.anchor = toOffset(attrs.anchor)
	}

	// 2. 组装单点图层；没有标题时不要写入 content，否则腾讯地图会把 undefined 画成文字
	const geometry = position
		? {
				id: MARKER_GEOMETRY_ID,
				styleId: MARKER_STYLE_ID,
				position,
				properties: attrs.extData || {}
		  }
		: null
	const markerContent = getMarkerContent(attrs)
	if (geometry && markerContent) {
		geometry.content = markerContent
	}

	return new TMap.MultiMarker({
		styles: {
			[MARKER_STYLE_ID]: new TMap.MarkerStyle(styleOptions)
		},
		geometries: geometry ? [geometry] : []
	})
}

/**
 * 读取标记要显示的文本。
 * 只接受字符串，避免把空值或对象转成页面上的异常文字。
 * @param {object} attrs 组件透传属性
 * @returns {string} 标记文本，没有可用文本时返回空字符串
 */
function getMarkerContent(attrs = {}) {
	// 1. 优先使用 title
	if (typeof attrs.title === 'string' && attrs.title) {
		return attrs.title
	}

	// 2. 兼容字符串 label
	if (typeof attrs.label === 'string' && attrs.label) {
		return attrs.label
	}

	// 3. 兼容 { content } 形式的 label
	if (
		attrs.label &&
		typeof attrs.label === 'object' &&
		typeof attrs.label.content === 'string' &&
		attrs.label.content
	) {
		return attrs.label.content
	}

	return ''
}

/**
 * 更新 MultiMarker 的坐标。
 * @param {object} marker MultiMarker 实例
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @param {Array|object} position 新坐标
 */
export function updateMultiMarkerPosition(marker, TMap, position) {
	const latLng = toLatLng(TMap, position)
	if (!marker || !latLng) return

	marker.updateGeometries([
		{
			id: MARKER_GEOMETRY_ID,
			styleId: MARKER_STYLE_ID,
			position: latLng
		}
	])
}

/**
 * 根据组件属性创建 MultiPolygon 图层。
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @param {object} attrs 组件透传属性
 * @returns {object} MultiPolygon 实例
 */
export function createMultiPolygon(TMap, attrs = {}) {
	return new TMap.MultiPolygon({
		styles: {
			[POLYGON_STYLE_ID]: createPolygonStyle(TMap, attrs)
		},
		geometries: [
			{
				id: POLYGON_GEOMETRY_ID,
				styleId: POLYGON_STYLE_ID,
				paths: toLatLngPath(TMap, attrs.path)
			}
		]
	})
}

/**
 * 把业务侧多边形样式转换成腾讯地图 PolygonStyle。
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @param {object} attrs 组件透传属性
 * @returns {object} PolygonStyle 实例
 */
export function createPolygonStyle(TMap, attrs = {}) {
	const fillColor = withOpacity(
		attrs.fillColor || 'rgba(55,119,255,0.16)',
		attrs.fillOpacity
	)
	const borderColor = withOpacity(
		attrs.strokeColor || attrs.borderColor || '#3777FF',
		attrs.strokeOpacity
	)
	const strokeWeight = Number(
		attrs.strokeWeight || attrs.borderWidth || attrs.borderWeight || 2
	)
	let borderDashArray = [0, 0]

	// 1. 虚线样式映射到腾讯地图 borderDashArray
	if (attrs.strokeStyle === 'dashed') {
		borderDashArray = [10, 10]
	}
	if (Array.isArray(attrs.strokeDasharray)) {
		borderDashArray = attrs.strokeDasharray
	} else if (Array.isArray(attrs.borderDashArray)) {
		borderDashArray = attrs.borderDashArray
	}

	return new TMap.PolygonStyle({
		color: fillColor,
		showBorder: attrs.showBorder !== false,
		borderColor,
		borderWidth: strokeWeight,
		borderDashArray
	})
}

/**
 * 更新多边形路径。
 * @param {object} polygon MultiPolygon 实例
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @param {Array} path 新路径
 */
export function updatePolygonPath(polygon, TMap, path) {
	if (!polygon) return

	polygon.updateGeometries([
		{
			id: POLYGON_GEOMETRY_ID,
			styleId: POLYGON_STYLE_ID,
			paths: toLatLngPath(TMap, path)
		}
	])
}

/**
 * 刷新多边形样式。
 * @param {object} polygon MultiPolygon 实例
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @param {object} attrs 最新属性
 */
export function updatePolygonStyle(polygon, TMap, attrs) {
	if (!polygon) return

	polygon.setStyles({
		[POLYGON_STYLE_ID]: createPolygonStyle(TMap, attrs)
	})
}

/**
 * 把海量点数据转换成腾讯地图散点图数据。
 * 兼容 { lnglat: [lng, lat] }、{ lng, lat } 和 [lng, lat]。
 * @param {Array} data 原始点数据
 * @returns {Array} DotPoint 数组
 */
export function toDotPoints(data) {
	if (!Array.isArray(data)) return []

	return data
		.map(item => {
			// 1. 已经是 lat / lng 结构时直接使用
			if (item && item.lat != null && item.lng != null) {
				return {
					lat: Number(item.lat),
					lng: Number(item.lng),
					styleId: item.styleId || 'default',
					properties: item.properties || item
				}
			}

			// 2. 兼容 lnglat 字段
			const raw = item && (item.lnglat || item.position || item)
			if (Array.isArray(raw) && raw.length >= 2) {
				return {
					lat: Number(raw[1]),
					lng: Number(raw[0]),
					styleId: (item && item.styleId) || 'default',
					properties: item
				}
			}

			if (raw && raw.lat != null && raw.lng != null) {
				return {
					lat: Number(raw.lat),
					lng: Number(raw.lng),
					styleId: (item && item.styleId) || 'default',
					properties: item
				}
			}

			return null
		})
		.filter(Boolean)
}

/**
 * 把海量点样式转换成腾讯地图散点图样式。
 * 支持 { url, size, anchor } 以及散点图原生样式集合。
 * @param {object} styleObject 原始样式
 * @returns {object} visualization.Dot 样式集合
 */
export function toDotStyles(styleObject = {}) {
	// 1. 已经是散点图样式集合时直接返回
	if (styleObject.default && styleObject.default.type) {
		return styleObject
	}

	const size = styleObject.size
	let width = Number(styleObject.width) || 10
	let height = Number(styleObject.height) || 10

	if (Array.isArray(size)) {
		width = Number(size[0]) || width
		height = Number(size[1]) || height
	} else if (size && typeof size.getWidth === 'function') {
		width = size.getWidth()
		height = size.getHeight()
	} else if (size && size.width) {
		width = Number(size.width) || width
		height = Number(size.height) || height
	}

	const src = styleObject.url || styleObject.src

	// 2. 有图片地址时使用图片散点，否则回退为圆形散点
	if (src) {
		return {
			default: {
				type: 'image',
				src,
				width,
				height,
				anchor: toOffset(
					styleObject.anchor || { x: width / 2, y: height / 2 }
				)
			}
		}
	}

	return {
		default: {
			type: 'circle',
			fillColor: styleObject.fillColor || 'rgba(56,124,234,0.75)',
			strokeColor: styleObject.strokeColor,
			strokeWidth: styleObject.strokeWidth || 0,
			radius: styleObject.radius || Math.max(width, height) / 2
		}
	}
}

/**
 * 根据一组坐标计算视野范围。
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @param {Array} positions 坐标列表
 * @returns {object|null} LatLngBounds，无有效坐标时返回 null
 */
export function createBounds(TMap, positions = []) {
	const latLngList = positions
		.map(position => toLatLng(TMap, position))
		.filter(Boolean)

	if (!latLngList.length) return null

	// 1. 创建空范围后逐点扩展
	const bounds = new TMap.LatLngBounds()
	latLngList.forEach(latLng => {
		bounds.extend(latLng)
	})

	return bounds
}

export {
	MARKER_GEOMETRY_ID,
	POLYGON_GEOMETRY_ID,
	POLYGON_STYLE_ID,
	MARKER_STYLE_ID
}
