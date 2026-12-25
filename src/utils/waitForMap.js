/**
 * 等待父级地图实例创建完成。
 * 子覆盖物可能早于地图初始化完成，因此需要轮询 getMap。
 * @param {Function} getMap 获取地图实例的方法
 * @param {number} timeout 最长等待毫秒数
 * @returns {Promise<object|null>} 地图实例，超时返回 null
 */
const waitForMap = function (getMap, timeout = 10000) {
	return new Promise(resolve => {
		const startTime = Date.now()

		/**
		 * 检查地图是否已经就绪，未就绪则继续等待。
		 */
		const check = () => {
			const map = typeof getMap === 'function' ? getMap() : null

			// 1. 地图已创建则立即返回
			if (map) {
				resolve(map)
				return
			}

			// 2. 超时后返回空，避免子组件一直挂起
			if (Date.now() - startTime >= timeout) {
				resolve(null)
				return
			}

			setTimeout(check, 30)
		}

		check()
	})
}

export default waitForMap
