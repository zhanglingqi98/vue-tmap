<template lang="pug">
.v-tmap-place-search-input
	input(
		:class="{ 'is-disabled': disabled }"
		:disabled="disabled"
		:placeholder="placeholder"
		:value="value"
		@blur="handleBlur()"
		@focus="handleFocus()"
		@input="handleInput($event)"
	)
	.option-ctn(v-if="placeList.length")
		.option(
			:title="place.name + place.cityname"
			@click="handlePlaceSelect(place)"
			v-for="place in placeList"
		)
			span.name {{ place.name }}
			span.city {{ place.cityname }}
</template>

<script>
import loader from '@/loader'
import { isParentNode, toLngLatArray } from '@/utils'

export default {
	name: 'VTMapPlaceSearchInput',
	model: {
		prop: 'value',
		event: 'change'
	},
	props: {
		value: {
			type: String,
			default: ''
		},
		placeholder: {
			type: String,
			default: ''
		},
		disabled: {
			type: Boolean,
			default: false
		},
		customEnable: {
			type: Boolean,
			default: true
		}
	},
	data() {
		return {
			TMap: null,
			placeSearch: null,
			placeList: [],
			place: null
		}
	},
	watch: {
		/**
		 * 选中地点变化后，同步名称、坐标和完整地点对象。
		 */
		place() {
			this.$emit('change', this.place ? this.place.name : '')
			this.$emit(
				'locationChange',
				this.place ? toLngLatArray(this.place.location) : null
			)
			this.$emit('placeChange', this.place)
		}
	},
	/**
	 * 挂载后监听全局点击，用于关闭下拉列表。
	 */
	mounted() {
		window.addEventListener('click', this.optionsHideListener, true)
		window.addEventListener('contextmenu', this.optionsHideListener, true)
	},
	/**
	 * 销毁前移除全局点击监听。
	 */
	beforeDestroy() {
		window.removeEventListener('click', this.optionsHideListener, true)
		window.removeEventListener(
			'contextmenu',
			this.optionsHideListener,
			true
		)
	},
	methods: {
		/**
		 * 创建关键词输入提示服务实例。
		 */
		async createPlaceSearch() {
			// 1. 等待 SDK 和 service 附加库
			this.TMap = await loader.load()

			if (!this.TMap.service || !this.TMap.service.Suggestion) {
				console.error('未加载 service 附加库，无法使用地点搜索')
				return
			}

			this.placeSearch = new this.TMap.service.Suggestion({
				pageSize: 10
			})
		},
		/**
		 * 把腾讯地图提示结果转换成组件内部地点结构。
		 * @param {object} item Suggestion 返回的单条 POI
		 * @returns {object} 统一后的地点对象
		 */
		normalizePlace(item) {
			return {
				id: item.id,
				name: item.title,
				cityname: item.city || item.province || '',
				address: item.address,
				location: item.location,
				raw: item
			}
		},
		/**
		 * 按当前输入关键字拉取地点提示列表。
		 */
		async getPlaceList() {
			if (!this.placeSearch) {
				await this.createPlaceSearch()
			}
			if (!this.placeSearch || !this.value) {
				this.placeList = []
				return
			}

			try {
				// 1. 调用关键词提示接口
				const result = await this.placeSearch.getSuggestions({
					keyword: this.value
				})

				// 2. 成功时写入下拉列表
				if (result && result.status === 0) {
					this.placeList = (result.data || []).map(item =>
						this.normalizePlace(item)
					)
				} else {
					this.placeList = []
				}
			} catch (error) {
				console.error('地点搜索失败:', error)
				this.placeList = []
			}
		},
		/**
		 * 输入变化时同步 v-model，并刷新提示列表。
		 * @param {Event} event 输入事件
		 */
		async handleInput(event) {
			this.$emit('change', event.target.value)
			await this.$nextTick()
			this.getPlaceList()
		},
		/**
		 * 选中某一条地点提示。
		 * @param {object|null} place 地点对象
		 */
		handlePlaceSelect(place = null) {
			this.place = place
			this.placeList = []
		},
		/**
		 * 输入框聚焦时，若已有关键字则重新拉取提示。
		 */
		handleFocus() {
			if (this.value?.trim()) {
				this.getPlaceList()
			}
		},
		/**
		 * 失焦时，若禁止自定义输入且内容未命中已选地点，则清空。
		 */
		handleBlur() {
			if (this.customEnable) return
			if (this.value !== this.place?.name) {
				this.clear()
			}
		},
		/**
		 * 点击组件外部时收起下拉列表。
		 * @param {Event} event 鼠标事件
		 */
		optionsHideListener(event) {
			if (isParentNode(this.$el, event.target)) return
			this.placeList = []
		},
		/**
		 * 清空当前选中地点和输入值。
		 */
		clear() {
			this.place = null
			this.$emit('change', '')
		}
	}
}
</script>

<style lang="stylus" scoped>
baseScroll($color = #AAAAAA) // 默认滚动条
	&::-webkit-scrollbar
		width 10px
	&::-webkit-scrollbar-track-piece
		background-color transparent
	&::-webkit-scrollbar-thumb
		border-radius 10px
		background-color transparent
	&:hover
		&::-webkit-scrollbar-track-piece
			background-color rgba($color, 0.2)
		&::-webkit-scrollbar-thumb
			background-color $color
			&:hover
				background-color: $color - #222222
.v-tmap-place-search-input
	position relative
	input
		display inline-block
		box-sizing border-box
		padding 0 15px
		width 100%
		height 40px
		outline 0
		border 1px solid #DCDFE6
		border-radius 4px
		background-color #FFF
		background-image none
		color #606266
		font-size inherit
		line-height 40px
		transition border-color 0.2s cubic-bezier(0.645, 0.045, 0.355, 1)
		-webkit-appearance none
		&::-webkit-input-placeholder
			color #C0C4CC
		&.is-disabled
			border-color #E4E7ED
			background-color #F5F7FA
			color #C0C4CC
			cursor not-allowed
	.option-ctn
		baseScroll()

		position absolute
		top 100%
		right 0
		left 0
		z-index 1
		overflow-y auto
		box-sizing border-box
		max-height 402px
		border 1px solid #DCDFE6
		background-color #FFFFFF
		.option
			overflow hidden
			padding-right 5px
			padding-left 15px
			height 40px
			text-overflow ellipsis
			white-space nowrap
			font-size 12px
			line-height @height
			cursor pointer
			&:hover
				background-color #F4F5F6
			.name
				color #424242
			.city
				margin-left 5px
				color #C1C1C1
</style>
