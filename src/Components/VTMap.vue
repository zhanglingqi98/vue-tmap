<template lang="pug">
.v-tmap-ctn
	.v-tmap(ref="tMap")
	template(v-if="TMap && tMap")
		slot(:TMap="TMap" :tMap="tMap")
</template>

<script>
import TMapManager from '@/index'
import loader from '@/loader'
import {
	listenerProxy,
	watchProps,
	normalizeMapOptions,
	toLatLng,
	getBaseMapByMode,
	applyMapModeStyle
} from '@/utils'

const watchedProps = [
	'zoom',
	[
		'center',
		function (tMap, newValue, oldValue) {
			if (newValue === oldValue) return
			tMap.setCenter(toLatLng(this.TMap, newValue))
		}
	],
	'pitch',
	'rotation',
	'minZoom',
	'maxZoom',
	[
		'cursor',
		function (tMap, value) {
			tMap.setCursorStyle(value)
		}
	],
	[
		'mapStyleId',
		function (tMap, value) {
			tMap.setMapStyleId(value)
		}
	],
	[
		'mapMode',
		function (tMap, value) {
			tMap.setBaseMap(getBaseMapByMode(value))
			applyMapModeStyle(tMap, value)
		}
	],
	[
		'baseMap',
		function (tMap, value) {
			tMap.setBaseMap(value)
		}
	]
]

export default {
	name: 'VTMap',
	/**
	 * 向子组件提供地图实例读取方法。
	 * @returns {{ getMap: Function }} 注入对象
	 */
	provide() {
		return {
			getMap: this.getMap
		}
	},
	data() {
		return {
			TMap: null,
			tMap: null,
			mapMode: 'road'
		}
	},
	/**
	 * 组件创建后开始初始化地图。
	 */
	created() {
		this._createMap()
	},
	/**
	 * 组件销毁时同步销毁地图实例。
	 */
	destroyed() {
		this._destroyMap()
	},
	methods: {
		/**
		 * 加载 SDK 并创建腾讯地图实例。
		 */
		async _createMap() {
			// 1. 等待 SDK 加载完成
			this.TMap = await loader.load()

			// 2. 合并全局参数和组件透传属性，并记下最终地图模式
			const mergedOptions = Object.assign(
				{},
				TMapManager.globalMapOptions,
				this.$attrs
			)
			this.mapMode = mergedOptions.mapMode || 'road'

			// 3. 规范化初始化参数后创建地图实例
			const options = normalizeMapOptions(this.TMap, mergedOptions)
			this.tMap = new this.TMap.Map(this.$refs.tMap, options)

			listenerProxy(this.tMap, this)
			watchProps(this.tMap, this, watchedProps)

			// 4. 先通知业务侧地图已就绪，避免子覆盖物 init 早于父组件拿到实例
			this.$emit('init', this.tMap, this.TMap)

			// 5. 按公路 / 水路模式应用底图样式，优先使用合并后的 mapMode
			await applyMapModeStyle(this.tMap, this.mapMode)
		},
		/**
		 * 销毁地图实例，释放 WebGL 资源。
		 */
		_destroyMap() {
			this.tMap && this.tMap.destroy()
		},
		/**
		 * 返回当前地图实例，供子覆盖物注入使用。
		 * @returns {object|null} 地图实例
		 */
		getMap() {
			return this.tMap
		}
	}
}
</script>

<style lang="stylus" scoped>
.v-tmap-ctn
	// 形成独立 stacking context（层叠上下文），把腾讯地图内部 z-index 限制在组件内，避免盖住业务侧浮层按钮
	position relative
	z-index 0
	height 100%
	.v-tmap
		height 100%
</style>
