import { typeOf } from '@/utils'

/**
 * 监听组件透传属性，并同步到地图覆盖物实例。
 * @param {object} mapObject 地图或覆盖物实例
 * @param {object} vm Vue 组件实例
 * @param {Array} props 需要监听的属性列表
 */
const watchProps = (mapObject, vm, props) => {
	props
		.map(prop => {
			if (typeOf(prop) === 'String')
				return { prop, watchProp: `$attrs.${prop}` }
			if (typeOf(prop) === 'Array')
				return {
					prop: prop[0],
					watchProp: `$attrs.${prop[0]}`,
					handler: prop[1]
				}
		})
		.forEach(({ watchProp, prop, handler }) => {
			vm.$watch(watchProp, (newValue, oldValue) => {
				try {
					// 1. 有自定义处理函数时交给业务侧更新
					if (handler) {
						handler.call(vm, mapObject, newValue, oldValue)
					} else {
						// 2. 否则按属性名调用实例上的 setXxx 方法
						mapObject[
							`set${prop.replace(prop[0], prop[0].toUpperCase())}`
						](newValue)
					}
				} catch (error) {
					// eslint-disable-next-line
					console.error('Props watch error:', error)
				}
			})
		})
}

export default watchProps
