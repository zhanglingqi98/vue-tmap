<script>
import loader from '@/loader'
import {
	listenerProxy,
	watchProps,
	waitForMap,
	createMultiPolygon,
	updatePolygonPath,
	updatePolygonStyle
} from '@/utils'

const watchedProps = [
	[
		'path',
		function (polygon, value) {
			updatePolygonPath(polygon, this.TMap, value)
		}
	],
	[
		'visible',
		function (polygon, value) {
			polygon.setVisible(value !== false)
		}
	],
	[
		'zIndex',
		function (polygon, value) {
			polygon.setZIndex(value)
		}
	],
	[
		'strokeColor',
		function (polygon) {
			updatePolygonStyle(polygon, this.TMap, this.$attrs)
		}
	],
	[
		'strokeOpacity',
		function (polygon) {
			updatePolygonStyle(polygon, this.TMap, this.$attrs)
		}
	],
	[
		'strokeWeight',
		function (polygon) {
			updatePolygonStyle(polygon, this.TMap, this.$attrs)
		}
	],
	[
		'strokeStyle',
		function (polygon) {
			updatePolygonStyle(polygon, this.TMap, this.$attrs)
		}
	],
	[
		'strokeDasharray',
		function (polygon) {
			updatePolygonStyle(polygon, this.TMap, this.$attrs)
		}
	],
	[
		'fillColor',
		function (polygon) {
			updatePolygonStyle(polygon, this.TMap, this.$attrs)
		}
	],
	[
		'fillOpacity',
		function (polygon) {
			updatePolygonStyle(polygon, this.TMap, this.$attrs)
		}
	]
]

export default {
	name: 'VTMapPolygon',
	inject: ['getMap'],
	data() {
		return {
			TMap: null,
			marker: null
		}
	},
	/**
	 * 组件创建后初始化多边形并挂到地图上。
	 */
	async created() {
		await this._createMarker()
		await this._addMarker()
	},
	/**
	 * 组件销毁时移除多边形。
	 */
	destroyed() {
		this._removeMarker()
	},
	methods: {
		/**
		 * 加载 SDK 并创建多边形图层。
		 */
		async _createMarker() {
			// 1. 等待腾讯地图 SDK
			this.TMap = await loader.load()

			// 2. 按当前属性创建 MultiPolygon
			this.marker = createMultiPolygon(this.TMap, this.$attrs)

			listenerProxy(this.marker, this)
			watchProps(this.marker, this, watchedProps)
		},
		/**
		 * 等待地图就绪后把多边形挂到地图上。
		 */
		async _addMarker() {
			const map = await waitForMap(this.getMap)
			if (!map || !this.marker) return

			this.marker.setMap(map)
			this.$emit('init', this.marker)
		},
		/**
		 * 从地图移除并销毁多边形图层。
		 */
		_removeMarker() {
			if (!this.marker) return

			this.marker.setMap(null)
			this.marker.destroy && this.marker.destroy()
			this.marker = null
		}
	},
	/**
	 * 多边形没有独立 DOM，渲染为空。
	 * @returns {null} 空节点
	 */
	render() {
		return null
	}
}
</script>
