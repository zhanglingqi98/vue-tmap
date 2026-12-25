<template lang="pug">
.app
	.version version {{ version }}
	.btn-ctn
		button(@click="handleFitView()") 自动适配视野
		button(@click="isRender = !isRender") 是否渲染 [{{ isRender }}]
		button(@click="isShow = !isShow") 显示隐藏切换 [{{ isShow }}]
	.maps-ctn
		.map-panel
			.map-title 公路地图
			.map-ctn
				VTMap(@init="handleRoadMapInit" mapMode="road")
					template(#default="{ TMap, tMap }")
						VTMapMarker(
							:offset="{ x: 0, y: 0 }"
							:position="markerPosition"
							:visible="isShow"
							@init="handleMarkerInit"
							anchor="center"
							v-if="isRender"
						)
							.marker-dot
						VTMapPolygon(
							:fillOpacity="0.2"
							:path="path"
							:strokeOpacity="0.5"
							:strokeWeight="2"
							:visible="isShow"
							@init="handlePolygonInit"
							fillColor="#e98989"
							strokeColor="#ec0000"
							strokeStyle="dashed"
							v-if="isRender"
						)
						VTMapMassMarks(
							:data="massLocationList"
							:styleObject="massStyleObject"
							:visible="isShow"
							@init="handleMassMarkInit"
							v-if="isRender"
						)
				.search-ctn
					VTMapPlaceSearchInput(
						:value="placeName1"
						@change="handlePlace1NameChange"
						@locationChange="handlePlace1LocationChange"
						@placeChange="handlePlace1Change"
						placeholder="允许自定义输入"
					)
					VTMapPlaceSearchInput(
						:customEnable="false"
						@locationChange="handlePlace2LocationChange"
						@placeChange="handlePlace2Change"
						placeholder="禁止自定义输入"
						v-model="placeName2"
					)
		.map-panel
			.map-title 水路地图
			.map-ctn
				VTMap(@init="handleWaterMapInit" mapMode="water")
					template(#default="{ TMap, tMap }")
						VTMapMarker(
							:offset="{ x: 0, y: 0 }"
							:position="markerPosition"
							:visible="isShow"
							anchor="center"
							v-if="isRender"
						)
							.marker-dot
						VTMapPolygon(
							:fillOpacity="0.2"
							:path="path"
							:strokeOpacity="0.5"
							:strokeWeight="2"
							:visible="isShow"
							fillColor="#7eb6d9"
							strokeColor="#1d6fa5"
							strokeStyle="dashed"
							v-if="isRender"
						)
</template>

<script>
import TMapManager from '@'
import { createBounds } from '@/utils'

export default {
	name: 'App',
	data() {
		return {
			version: TMapManager.version,
			roadMap: null,
			waterMap: null,
			TMap: null,
			isRender: true,
			isShow: true,
			markerPosition: [118.369659, 31.312356],
			path: [
				[118.955969, 32.301212],
				[118.652472, 32.191452],
				[118.788428, 32.050723],
				[119.053473, 32.169368]
			],
			placeName1: '北京燕莎奥特莱斯购物中心',
			placeName2: '',
			massLocationList: [],
			massStyleObject: {
				width: 10,
				height: 10,
				fillColor: 'rgba(47,125,255,0.75)'
			}
		}
	},
	/**
	 * 挂载后生成海量点演示数据。
	 */
	mounted() {
		this.massLocationList = this.createLocationList(200)
	},
	methods: {
		/**
		 * 公路地图初始化完成后缓存实例。
		 * @param {object} tMap 地图实例
		 * @param {object} TMap SDK 命名空间
		 */
		handleRoadMapInit(tMap, TMap) {
			this.roadMap = tMap
			this.TMap = TMap
		},
		/**
		 * 水路地图初始化完成后缓存实例。
		 * @param {object} tMap 地图实例
		 * @param {object} TMap SDK 命名空间
		 */
		handleWaterMapInit(tMap, TMap) {
			this.waterMap = tMap
			this.TMap = TMap
		},
		/**
		 * 根据标记点和多边形范围，同时适配公路地图和水路地图视野。
		 */
		handleFitView() {
			if (!this.TMap) return

			// 1. 收集当前演示用到的坐标
			const positions = [this.markerPosition].concat(this.path)
			const bounds = createBounds(this.TMap, positions)
			if (!bounds) return

			// 2. 分别调整两张地图的视野
			this.roadMap && this.roadMap.fitBounds(bounds, { padding: 40 })
			this.waterMap && this.waterMap.fitBounds(bounds, { padding: 40 })
		},
		/**
		 * 生成指定数量的随机坐标，用于海量点演示。
		 * @param {number} num 点数量
		 * @returns {Array} 坐标列表
		 */
		createLocationList(num) {
			const data = []

			// 1. 在南京附近随机生成经纬度
			for (let i = 0, len = num; i < len; i++) {
				data.push({
					lnglat: [
						118.384004 +
							(Math.random() > 0.5 ? 1 : -1) * Math.random(),
						31.318309 +
							(Math.random() > 0.5 ? 1 : -1) * Math.random()
					]
				})
			}

			return data
		},
		/**
		 * 标记初始化回调。
		 */
		handleMarkerInit() {
			console.log('marker init')
		},
		/**
		 * 海量点图层初始化回调。
		 */
		handleMassMarkInit() {
			console.log('mass mark init')
		},
		/**
		 * 多边形初始化回调。
		 */
		handlePolygonInit() {
			console.log('polygon init')
		},
		/**
		 * 第一个搜索框地点变化回调。
		 * @param {object} place 地点对象
		 */
		handlePlace1Change(place) {
			console.log('place1 change: ', place)
		},
		/**
		 * 第一个搜索框名称变化回调。
		 * @param {string} name 地点名称
		 */
		handlePlace1NameChange(name) {
			this.placeName1 = name
			console.log('place1 name change: ', name)
		},
		/**
		 * 第一个搜索框坐标变化回调。
		 * @param {Array} location [lng, lat]
		 */
		handlePlace1LocationChange(location) {
			console.log('place1 location change: ', location)
		},
		/**
		 * 第二个搜索框地点变化回调。
		 * @param {object} place 地点对象
		 */
		handlePlace2Change(place) {
			console.log('place2 change: ', place)
		},
		/**
		 * 第二个搜索框坐标变化回调。
		 * @param {Array} location [lng, lat]
		 */
		handlePlace2LocationChange(location) {
			console.log('place2 location change: ', location)
		}
	}
}
</script>

<style lang="stylus">
body
	margin 0
	padding 0
.app
	position relative
	height 100vh
	.version
		position absolute
		top 0
		right 20px
		height 40px
		line-height @height
		z-index 2
	.btn-ctn
		height 40px
		button
			padding 0 20px
			height @height
			outline none
			border 1px solid #CCCCCC
			background-color #EEEEEE
			color #424242
			line-height @height
			cursor pointer
			&:hover
				background-color #FFFFFF
		button+button
			border-left none
	.maps-ctn
		display flex
		height calc(100% - 40px)
		.map-panel
			display flex
			flex 1
			flex-direction column
			min-width 0
			border-right 1px solid #DDDDDD
			&:last-child
				border-right none
			.map-title
				height 36px
				padding 0 16px
				background-color #F7F7F7
				color #424242
				font-size 14px
				line-height 36px
			.map-ctn
				position relative
				flex 1
				min-height 0
				.search-ctn
					position absolute
					top 20px
					left 20px
					z-index 1
					width 300px
	.marker-dot
		width 16px
		height 16px
		border 2px solid #FFFFFF
		border-radius 50%
		background-color #2F7DFF
		box-shadow 0 0 6px rgba(0, 0, 0, 0.35)
</style>
