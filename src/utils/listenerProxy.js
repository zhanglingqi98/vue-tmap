/**
 * 把 Vue 组件监听器代理到地图或覆盖物实例事件上。
 * @param {object} mapObject 地图或覆盖物实例
 * @param {object} vm Vue 组件实例
 */
const listenerProxy = (mapObject, vm) => {
	const listeners = vm.$listeners

	// 1. 遍历组件声明的事件，并转发到地图实例
	for (const event in listeners) {
		if (Object.hasOwnProperty.call(listeners, event)) {
			const handler = listeners[event]

			mapObject.on(event, (...args) => {
				handler(...args)
			})
		}
	}
}

export default listenerProxy
