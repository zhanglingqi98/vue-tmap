<template lang="pug">
.v-tmap-marker
	.v-tmap-marker-content(ref="content")
		slot
</template>
<script>
import loader from '@/loader'
import {
	listenerProxy,
	watchProps,
	waitForMap,
	toLatLng,
	toLngLat,
	createDomMarkerClass,
	createMultiMarker,
	updateMultiMarkerPosition
} from '@/utils'

const watchedProps = [
	[
		'position',
		function (marker, value) {
			if (this.hasSlot) {
				marker.setPosition(toLatLng(this.TMap, value))
				return
			}
			updateMultiMarkerPosition(marker, this.TMap, value)
		}
	],
	[
		'anchor',
		function (marker, value) {
			if (this.hasSlot && marker.setAnchor) {
				marker.setAnchor(value)
			}
		}
	],
	[
		'offset',
		function (marker, value) {
			if (this.hasSlot && marker.setOffset) {
				marker.setOffset(value)
			}
		}
	],
	[
		'visible',
		function (marker, value) {
			marker.setVisible(value !== false)
			value && this._updateMarkerContent()
		}
	],
	[
		'zIndex',
		function (marker, value) {
			if (marker.setzIndex) {
				marker.setzIndex(value)
				return
			}
			marker.setZIndex && marker.setZIndex(value)
		}
	],
	[
		'cursor',
		function (marker, value) {
			marker.setCursor && marker.setCursor(value)
		}
	]
]

export default {
	name: 'VTMapMarker',
	inject: ['getMap'],
	data() {
		return {
			TMap: null,
			marker: null,
			isFixedMarkerSize: false,
			dragging: false
		}
	},
	computed: {
		/**
		 * 判断当前标记是否使用了默认插槽。
		 * @returns {boolean} 是否存在插槽内容
		 */
		hasSlot() {
			return !!this.$scopedSlots.default
		},
		/**
		 * 判断当前标记是否允许拖拽。
		 * @returns {boolean} 是否可拖拽
		 */
		draggable() {
			return (
				this.$attrs.draggable === true || this.$attrs.draggable === ''
			)
		}
	},
	/**
	 * 销毁前移除拖拽监听。
	 */
	beforeDestroy() {
		this.unbindDrag()
		this._resetMarkerContent()
	},
	/**
	 * 挂载后创建并添加标记。
	 */
	async mounted() {
		await this._addMarker()
	},
	/**
	 * 首次更新后校正插槽尺寸，保证自定义标记定位准确。
	 */
	async updated() {
		if (!this.marker) return
		if (this.isFixedMarkerSize) return

		this.isFixedMarkerSize = true

		await this.$nextTick()

		this._updateMarkerContent()
	},
	/**
	 * 销毁时移除标记覆盖物。
	 */
	destroyed() {
		this._removeMarker()
	},
	methods: {
		/**
		 * 加载 SDK，并按是否存在插槽创建对应覆盖物。
		 * @param {object} map 地图实例，DOM 覆盖物创建时必须传入
		 */
		async _createMarker(map) {
			// 1. 等待腾讯地图 SDK
			this.TMap = await loader.load()

			// 2. 有插槽时使用 DOM 覆盖物，否则使用 MultiMarker
			if (this.hasSlot) {
				const DomMarker = createDomMarkerClass(this.TMap)
				this.marker = new DomMarker({
					map,
					position: toLatLng(this.TMap, this.$attrs.position),
					content: this._getMarkerContent(),
					anchor: this.$attrs.anchor || 'center',
					offset: this.$attrs.offset,
					zIndex: this.$attrs.zIndex,
					visible: this.$attrs.visible !== false,
					cursor: this.$attrs.cursor
				})
			} else {
				this.marker = createMultiMarker(this.TMap, this.$attrs)
			}

			listenerProxy(this.marker, this)
			watchProps(this.marker, this, watchedProps)
		},
		/**
		 * 读取插槽内容节点。
		 * @returns {HTMLElement|null} 插槽容器，无插槽时返回 null
		 */
		_getMarkerContent() {
			return this.hasSlot ? this.$refs.content : null
		},
		/**
		 * 在插槽尺寸稳定后刷新 DOM 覆盖物内容和位置。
		 */
		_updateMarkerContent() {
			if (!this.hasSlot || !this.marker) return

			this.marker.setContent(this._getMarkerContent())
		},
		/**
		 * 销毁前把插槽节点移回组件根节点，避免 Vue 卸载时报错。
		 */
		_resetMarkerContent() {
			if (!this.hasSlot || !this.$refs.content) return

			this.$el.appendChild(this.$refs.content)
		},
		/**
		 * 等待地图就绪后把标记添加到地图上。
		 */
		async _addMarker() {
			// 1. 等待父级地图实例
			const map = await waitForMap(this.getMap)
			if (!map) return

			// 2. 地图就绪后再创建覆盖物，避免 DOMOverlay 缺少 map
			await this._createMarker(map)
			if (!this.marker) return

			// 3. 挂载覆盖物并通知外部
			this.marker.setMap(map)
			this.$emit('init', this.marker)

			// 4. 业务开启拖拽时绑定鼠标事件
			if (this.draggable) {
				this.bindDrag()
			}
		},
		/**
		 * 从地图移除并销毁标记覆盖物。
		 */
		_removeMarker() {
			if (!this.marker) return

			this.unbindDrag()
			this.marker.setMap(null)
			this.marker.destroy && this.marker.destroy()
			this.marker = null
		},
		/**
		 * 给自定义 DOM 标记绑定拖拽事件。
		 */
		bindDrag() {
			// 1. 仅 DOM 标记支持页面内拖拽
			if (!this.marker || !this.marker.dom) return

			this.marker.dom.style.cursor = 'move'
			this.marker.dom.addEventListener('mousedown', this.handleMouseDown)
		},
		/**
		 * 移除拖拽相关监听。
		 */
		unbindDrag() {
			if (this.marker && this.marker.dom) {
				this.marker.dom.removeEventListener(
					'mousedown',
					this.handleMouseDown
				)
			}

			document.removeEventListener('mousemove', this.handleMouseMove)
			document.removeEventListener('mouseup', this.handleMouseUp)
		},
		/**
		 * 开始拖拽标记。
		 * @param {MouseEvent} event 鼠标按下事件
		 */
		handleMouseDown(event) {
			event.preventDefault()
			event.stopPropagation()
			this.dragging = true
			document.addEventListener('mousemove', this.handleMouseMove)
			document.addEventListener('mouseup', this.handleMouseUp)
		},
		/**
		 * 拖拽过程中同步标记位置并抛出 dragging 事件。
		 * @param {MouseEvent} event 鼠标移动事件
		 */
		handleMouseMove(event) {
			if (!this.dragging) return

			const lnglat = this.updateMarkerPosition(event)
			if (!lnglat) return

			this.$emit('dragging', { latLng: lnglat, lnglat })
		},
		/**
		 * 结束拖拽并抛出 dragend 事件。
		 * @param {MouseEvent} event 鼠标抬起事件
		 */
		handleMouseUp(event) {
			if (!this.dragging) return

			this.dragging = false
			document.removeEventListener('mousemove', this.handleMouseMove)
			document.removeEventListener('mouseup', this.handleMouseUp)

			const lnglat = this.updateMarkerPosition(event)
			if (!lnglat) return

			this.$emit('dragend', { latLng: lnglat, lnglat })
		},
		/**
		 * 把鼠标位置转换成经纬度，并更新标记坐标。
		 * @param {MouseEvent} event 鼠标事件
		 * @returns {{ lng: number, lat: number }|null} 当前经纬度
		 */
		updateMarkerPosition(event) {
			const map = this.getMap && this.getMap()
			const TMap = window.TMap

			if (!map || !TMap || !this.marker) return null

			// 1. 计算鼠标在地图容器中的像素位置
			const rect = map.getContainer().getBoundingClientRect()
			const pixel = new TMap.Point(
				event.clientX - rect.left,
				event.clientY - rect.top
			)

			// 2. 像素转经纬度后写回覆盖物
			const latLng = map.unprojectFromContainer(pixel)
			this.marker.setPosition(latLng)

			return toLngLat(latLng)
		}
	}
}
</script>

<style lang="stylus" scoped></style>
