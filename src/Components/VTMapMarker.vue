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
			isFixedMarkerSize: false
		}
	},
	computed: {
		/**
		 * 判断当前标记是否使用了默认插槽。
		 * @returns {boolean} 是否存在插槽内容
		 */
		hasSlot() {
			return !!this.$scopedSlots.default
		}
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
	 * 销毁前回收插槽 DOM。
	 */
	beforeDestroy() {
		this._resetMarkerContent()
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
		},
		/**
		 * 从地图移除并销毁标记覆盖物。
		 */
		_removeMarker() {
			if (!this.marker) return

			this.marker.setMap(null)
			this.marker.destroy && this.marker.destroy()
			this.marker = null
		}
	}
}
</script>

<style lang="stylus" scoped></style>
