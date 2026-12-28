<script>
import loader from '@/loader'
import { waitForMap } from '@/utils'

/**
 * 把像素或尺寸对象转成数值宽高。
 * @param {object|Array|number} size 原始尺寸
 * @returns {{ width: number, height: number }} 宽高
 */
function getSize(size) {
	if (Array.isArray(size)) {
		return {
			width: Number(size[0]) || 10,
			height: Number(size[1]) || 10
		}
	}

	if (size && typeof size.getWidth === 'function') {
		return {
			width: size.getWidth(),
			height: size.getHeight()
		}
	}

	if (size && size.width) {
		return {
			width: Number(size.width) || 10,
			height: Number(size.height) || 10
		}
	}

	return {
		width: 10,
		height: 10
	}
}

/**
 * 把锚点对象转成 { x, y }。
 * @param {object} anchor 原始锚点
 * @param {number} width 图标宽度
 * @param {number} height 图标高度
 * @returns {{ x: number, y: number }} 锚点
 */
function getAnchor(anchor, width, height) {
	if (anchor && typeof anchor.getX === 'function') {
		return {
			x: anchor.getX(),
			y: anchor.getY()
		}
	}

	if (anchor && anchor.x != null) {
		return {
			x: Number(anchor.x) || 0,
			y: Number(anchor.y) || 0
		}
	}

	return {
		x: width / 2,
		y: height / 2
	}
}

/**
 * 把图片地址转成散点图可加载的绝对地址。
 * webpack（打包工具）产出的相对路径在部分环境下无法被地图图层直接读取。
 * @param {string} src 原始图片地址
 * @returns {string} 绝对地址或原始地址
 */
function toAbsoluteUrl(src) {
	if (!src || typeof src !== 'string') return src
	if (/^(https?:)?\/\//.test(src) || src.indexOf('data:') === 0) return src

	try {
		return new URL(src, window.location.origin).href
	} catch (error) {
		return src
	}
}

/**
 * 把单条海量点样式转换成散点图样式。
 * @param {object} styleObject 原始样式
 * @returns {object} Dot 样式
 */
function toDotStyle(styleObject = {}) {
	const size = getSize(styleObject.size)
	const src = toAbsoluteUrl(styleObject.url || styleObject.src)

	if (src) {
		return {
			type: 'image',
			src,
			width: size.width,
			height: size.height,
			anchor: getAnchor(styleObject.anchor, size.width, size.height)
		}
	}

	return {
		type: 'circle',
		fillColor: styleObject.fillColor || 'rgba(56,124,234,0.75)',
		radius: Math.max(size.width, size.height) / 2
	}
}

/**
 * 生成样式去重键，避免为每个点重复创建相同图标样式。
 * @param {object} style 散点图样式
 * @returns {string} 去重键
 */
function getStyleKey(style) {
	if (!style) return 'empty'
	if (style.type === 'image') {
		return [
			'image',
			style.src,
			style.width,
			style.height,
			style.anchor && style.anchor.x,
			style.anchor && style.anchor.y
		].join('|')
	}

	return ['circle', style.fillColor, style.radius].join('|')
}

/**
 * 读取海量点图层的缩放显示范围和绘制层级。
 * 腾讯散点图可用 minZoom / maxZoom 自行切换显隐。
 * @param {object} attrs 组件透传属性
 * @returns {{ minZoom: number, maxZoom: number, zIndex: number|undefined }} 图层显示参数
 */
function getLayerViewOptions(attrs = {}) {
	const minZoom = Number(attrs.minZoom)
	const maxZoom = Number(attrs.maxZoom)
	const zIndex = Number(attrs.zIndex)

	return {
		minZoom: Number.isFinite(minZoom) ? minZoom : 3,
		maxZoom: Number.isFinite(maxZoom) ? maxZoom : 22,
		zIndex: Number.isFinite(zIndex) ? zIndex : undefined
	}
}

/**
 * 把海量点样式集合转换成散点图 styles。
 * 支持单一样式对象和按索引排列的样式数组，并对重复图标做合并。
 * @param {object|Array} styleObject 原始样式
 * @returns {{ styles: object, styleIdMap: object }} 样式集合和原始索引映射
 */
function toDotStyles(styleObject = {}) {
	if (Array.isArray(styleObject)) {
		const styles = {}
		const styleIdMap = {}
		const keyToId = {}

		styleObject.forEach((item, index) => {
			const style = toDotStyle(item)
			const key = getStyleKey(style)

			// 1. 相同图标复用同一个 styleId，减少缩放时的样式切换开销
			if (!keyToId[key]) {
				const styleId = 's' + Object.keys(keyToId).length
				keyToId[key] = styleId
				styles[styleId] = style
			}

			styleIdMap[String(index)] = keyToId[key]
		})

		if (!styles.default) {
			styles.default = toDotStyle(styleObject[0] || {})
		}

		return { styles, styleIdMap }
	}

	return {
		styles: {
			default: toDotStyle(styleObject)
		},
		styleIdMap: null
	}
}

/**
 * 把业务点数据转换成散点图数据。
 * @param {Array} data 原始点列表
 * @param {object|Array} styleObject 样式对象或样式数组
 * @returns {Array} DotPoint 数组
 */
function toDotPoints(data, styleObject) {
	if (!Array.isArray(data)) return []

	const styleInfo = toDotStyles(styleObject)
	const useStyleArray = Array.isArray(styleObject)

	return data
		.map((item, index) => {
			const raw = item && (item.lnglat || item.position || item)
			let lng
			let lat

			if (Array.isArray(raw) && raw.length >= 2) {
				lng = Number(raw[0])
				lat = Number(raw[1])
			} else if (raw && raw.lng != null && raw.lat != null) {
				lng = Number(raw.lng)
				lat = Number(raw.lat)
			} else if (item && item.lng != null && item.lat != null) {
				lng = Number(item.lng)
				lat = Number(item.lat)
			} else {
				return null
			}

			const rawStyleId =
				item && item.style != null ? String(item.style) : String(index)

			return {
				lat,
				lng,
				styleId: useStyleArray
					? styleInfo.styleIdMap[rawStyleId] || 'default'
					: 'default',
				properties: item
			}
		})
		.filter(Boolean)
}

/**
 * 从散点对象中还原业务点数据。
 * 腾讯 DotPoint（散点数据）点击空白处时会返回 null，需要先判空。
 * @param {object|null} dot 散点对象
 * @param {Array} originData 业务侧原始点列表
 * @returns {object|null} 业务点数据
 */
function getMassMarkBusinessData(dot, originData) {
	// 1. 未拾取到散点时直接返回
	if (!dot) return null

	// 2. 优先使用写入散点时挂上的原始业务对象
	if (dot.properties) return dot.properties

	// 3. SDK 丢掉扩展字段时，按经纬度回查业务点
	if (Array.isArray(originData) && dot.lng != null && dot.lat != null) {
		const matched = originData.find(item => {
			if (!item) return false
			const raw = item.lnglat || item.position || item
			let lng
			let lat

			if (Array.isArray(raw) && raw.length >= 2) {
				lng = Number(raw[0])
				lat = Number(raw[1])
			} else if (raw && raw.lng != null && raw.lat != null) {
				lng = Number(raw.lng)
				lat = Number(raw.lat)
			} else if (item.lng != null && item.lat != null) {
				lng = Number(item.lng)
				lat = Number(item.lat)
			} else if (item.lon != null && item.lat != null) {
				lng = Number(item.lon)
				lat = Number(item.lat)
			} else {
				return false
			}

			return lng === Number(dot.lng) && lat === Number(dot.lat)
		})
		if (matched) return matched
	}

	return dot
}

/**
 * 把散点图点击事件整理成带业务数据的结构。
 * @param {object} event 散点图原始点击事件
 * @param {Array} originData 业务侧原始点列表
 * @returns {object} 点击事件
 */
function normalizeMassMarksEvent(event, originData) {
	// 1. 空事件直接返回
	if (!event || typeof event !== 'object') return event

	// 2. 已经带业务 data 时直接复用
	if (event.data) return event

	// 3. 从腾讯散点图 detail.dot 中还原业务数据
	const dot =
		(event.detail && event.detail.dot) ||
		event.dot ||
		event.geometry ||
		null
	const data = getMassMarkBusinessData(dot, originData)

	return {
		data,
		originEvent: event,
		latLng: dot
	}
}

export default {
	name: 'VTMapMassMarks',
	inject: ['getMap'],
	data() {
		return {
			marker: null,
			originData: []
		}
	},
	watch: {
		/**
		 * 数据变化后刷新散点。
		 */
		'$attrs.data'(value) {
			this.originData = Array.isArray(value) ? value : []
			if (!this.marker) return
			this.marker.setData(
				toDotPoints(this.originData, this.$attrs.styleObject)
			)
		},
		/**
		 * 样式变化后刷新散点样式。
		 */
		'$attrs.styleObject'(value) {
			if (!this.marker) return
			this.marker.setStyles(toDotStyles(value || {}).styles)
			this.marker.setData(toDotPoints(this.originData, value || {}))
		},
		/**
		 * 显隐变化后切换图层显示状态。
		 */
		'$attrs.visible'(value) {
			if (!this.marker) return
			this.marker[value === false ? 'hide' : 'show']()
		},
		/**
		 * 最小缩放级别变化后同步到散点图层。
		 */
		'$attrs.minZoom'(value) {
			// 1. 图层未就绪或不支持该方法时直接返回
			if (!this.marker || typeof this.marker.setMinZoom !== 'function') {
				return
			}

			// 2. 合法数值才同步最小缩放级别
			const minZoom = Number(value)
			if (Number.isFinite(minZoom)) this.marker.setMinZoom(minZoom)
		},
		/**
		 * 最大缩放级别变化后同步到散点图层。
		 */
		'$attrs.maxZoom'(value) {
			// 1. 图层未就绪或不支持该方法时直接返回
			if (!this.marker || typeof this.marker.setMaxZoom !== 'function') {
				return
			}

			// 2. 合法数值才同步最大缩放级别
			const maxZoom = Number(value)
			if (Number.isFinite(maxZoom)) this.marker.setMaxZoom(maxZoom)
		},
		/**
		 * 绘制层级变化后同步到散点图层。
		 */
		'$attrs.zIndex'(value) {
			// 1. 图层未就绪或不支持该方法时直接返回
			if (!this.marker || typeof this.marker.setZIndex !== 'function') {
				return
			}

			// 2. 合法数值才同步绘制层级
			const zIndex = Number(value)
			if (Number.isFinite(zIndex)) this.marker.setZIndex(zIndex)
		}
	},
	/**
	 * 组件创建后初始化海量点图层。
	 */
	async created() {
		await this._createMarker()
		await this._addMarker()
	},
	/**
	 * 组件销毁时移除海量点图层。
	 */
	destroyed() {
		this._removeMarker()
	},
	methods: {
		/**
		 * 加载 SDK 并创建海量散点图层。
		 */
		async _createMarker() {
			// 1. 等待腾讯地图 SDK
			const TMap = await loader.load()

			if (!TMap.visualization || !TMap.visualization.Dot) {
				console.error('未加载 visualization 附加库，无法创建海量点图层')
				return
			}

			const styleInfo = toDotStyles(this.$attrs.styleObject || {})
			const viewOptions = getLayerViewOptions(this.$attrs)

			// 2. 转换数据和样式后创建散点图，并按业务传入的缩放范围控制显隐
			this.marker = new TMap.visualization.Dot({
				styles: styleInfo.styles,
				faceTo: 'screen',
				enableBloom: false,
				minZoom: viewOptions.minZoom,
				maxZoom: viewOptions.maxZoom,
				zIndex: viewOptions.zIndex
			})
			this.originData = Array.isArray(this.$attrs.data)
				? this.$attrs.data
				: []
			this.marker.setData(
				toDotPoints(this.originData, this.$attrs.styleObject)
			)
			this.marker.on('click', event => {
				this._handleDotClick(event)
			})
		},
		/**
		 * 处理散点点击。空白处点击时腾讯会返回空点，此时不向业务抛事件。
		 * @param {object} event 散点图原始点击事件
		 */
		_handleDotClick(event) {
			// 1. 还原业务点数据
			const payload = normalizeMassMarksEvent(event, this.originData)

			// 2. 未点中散点时直接忽略，避免业务侧读取空对象
			if (!payload || !payload.data) return

			this.$emit('click', payload)
		},
		/**
		 * 等待地图就绪后把散点图层加到地图上。
		 */
		async _addMarker() {
			const map = await waitForMap(this.getMap)
			if (!map || !this.marker) return

			this.marker.addTo(map)

			if (this.$attrs.visible === false) {
				this.marker.hide()
			}

			this.$emit('init', this.marker)
		},
		/**
		 * 从地图移除并销毁散点图层。
		 */
		_removeMarker() {
			if (!this.marker) return

			this.marker.remove && this.marker.remove()
			this.marker.destroy && this.marker.destroy()
			this.marker = null
		}
	},
	/**
	 * 海量点图层没有独立 DOM，渲染为空。
	 * @returns {null} 空节点
	 */
	render() {
		return null
	}
}
</script>
