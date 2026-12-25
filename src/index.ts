import loader from './loader'
import Components from './Components'
import { version } from './config'

let _globalMapOptions = {}

export default class TMapManager {
	/**
	 * 获取腾讯地图 SDK 加载器。
	 * @returns Loader 单例
	 */
	static get TMapLoader() {
		return loader
	}
	/**
	 * 获取全局地图初始化参数。
	 * @returns 全局地图参数对象
	 */
	static get globalMapOptions() {
		return _globalMapOptions
	}
	/**
	 * 获取当前插件版本号。
	 * @returns 版本号字符串
	 */
	static get version() {
		return version
	}
	/**
	 * 向 Vue 注册全部地图组件。
	 * @param Vue Vue 构造函数
	 */
	static install(Vue: any) {
		Components.forEach(Component => {
			Vue.component(Component.name, Component)
		})
	}
	/**
	 * 初始化腾讯地图 SDK，并缓存全局地图参数。
	 * @param options 加载配置，包含 key、version、libraries 和 globalMapOptions
	 * @returns Promise，完成后得到 TMap 命名空间
	 */
	static async initTMap({ globalMapOptions = {}, ...args }) {
		// 1. 缓存全局地图参数，供地图组件初始化时合并
		_globalMapOptions = Object.assign({}, globalMapOptions)

		// 2. 写入加载器配置并开始加载 SDK
		loader.config({ ...args } as TMapLoaderConfigOptions)

		return await loader.load()
	}
	constructor() {}
}
