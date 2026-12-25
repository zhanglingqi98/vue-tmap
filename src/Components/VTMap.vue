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
			tMap: null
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

			// 2. 合并全局参数和组件透传属性，并做字段规范化
			const options = normalizeMapOptions(
				this.TMap,
				Object.assign({}, TMapManager.globalMapOptions, this.$attrs)
			)

			// 3. 创建地图实例并绑定事件、属性监听
			this.tMap = new this.TMap.Map(this.$refs.tMap, options)

			listenerProxy(this.tMap, this)
			watchProps(this.tMap, this, watchedProps)

			// 4. 按公路 / 水路模式应用底图样式
			await applyMapModeStyle(this.tMap, this.$attrs.mapMode)

			this.$emit('init', this.tMap, this.TMap)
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
	height 100%
	.v-tmap
		height 100%
</style>
