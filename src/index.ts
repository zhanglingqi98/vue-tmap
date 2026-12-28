import loader from './loader'
import Components from './Components'
import { version } from './config'
import {
	toLatLng as convertToLatLng,
	toLngLat as convertToLngLat,
	getPolygonPath as readPolygonPath
} from './utils/coord'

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
	/**
	 * 把业务坐标转换成腾讯地图 LatLng。
	 * @param TMap 腾讯地图 SDK 命名空间
	 * @param position 原始坐标，支持 [lng, lat] 或 { lng, lat }
	 * @returns LatLng 实例，无法识别时返回 null
	 */
	static toLatLng(TMap: any, position: any) {
		return convertToLatLng(TMap, position)
	}
	/**
	 * 把坐标转换成业务层沿用的 { lng, lat }。
	 * @param position 原始坐标或 LatLng
	 * @returns 统一坐标对象，无法识别时返回 null
	 */
	static toLngLat(position: any) {
		return convertToLngLat(position)
	}
	/**
	 * 从多边形覆盖物中读取路径点。
	 * @param polygon 多边形覆盖物或编辑结果
	 * @returns 路径点列表
	 */
	static getPolygonPath(polygon: any) {
		return readPolygonPath(polygon)
	}
	constructor() {}
}

export {
	convertToLatLng as toLatLng,
	convertToLngLat as toLngLat,
	readPolygonPath as getPolygonPath
}
