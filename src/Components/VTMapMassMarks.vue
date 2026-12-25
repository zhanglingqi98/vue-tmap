<script>
import loader from '@/loader'
import {
	listenerProxy,
	watchProps,
	waitForMap,
	toDotPoints,
	toDotStyles
} from '@/utils'

const watchedProps = [
	[
		'data',
		function (marker, value) {
			marker.setData(toDotPoints(value))
		}
	],
	[
		'styleObject',
		function (marker, value) {
			marker.setStyles(toDotStyles(value))
		}
	],
	[
		'visible',
		function (marker, value) {
			marker[value === false ? 'hide' : 'show']()
		}
	]
]

export default {
	name: 'VTMapMassMarks',
	inject: ['getMap'],
	data() {
		return {
			marker: null
		}
	},
	/**
	 * 组件创建后初始化海量点图层并挂到地图上。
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

			// 2. 转换数据和样式后创建散点图
			this.marker = new TMap.visualization.Dot({
				styles: toDotStyles(this.$attrs.styleObject || {}),
				faceTo: 'screen'
			})
			this.marker.setData(toDotPoints(this.$attrs.data || []))

			listenerProxy(this.marker, this)
			watchProps(this.marker, this, watchedProps)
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
