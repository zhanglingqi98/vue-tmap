type TMap = any

type TMapLoaderConfigOptions = {
	/**
	 * 腾讯地图 API 密钥
	 */
	key: string
	/**
	 * SDK 版本，默认 1.exp
	 */
	version?: string
	/**
	 * 附加库列表，例如 service、visualization、tools、geometry
	 */
	libraries?: Array<string>
}

/**
 * 腾讯地图 SDK 加载器
 */
interface ITMapLoader {
	/**
	 * 腾讯地图 API 密钥
	 */
	key: string
	/**
	 * SDK 版本
	 */
	version: string
	/**
	 * 附加库列表
	 */
	libraries: Array<string>
	/**
	 * 回调函数名称
	 */
	callbackName: string
	/**
	 * 是否已加载 SDK
	 */
	isSdkLoaded: boolean
	/**
	 * 是否正在加载 SDK
	 */
	isSdkLoading: boolean
	/**
	 * 加载完成后的回调函数列表
	 */
	callbacks: Array<() => void>
	/**
	 * 配置腾讯地图 SDK 加载器
	 * @param options 腾讯地图 SDK 加载器配置项
	 * @returns
	 */
	config: (options: TMapLoaderConfigOptions) => void
	/**
	 * 加载腾讯地图 SDK
	 * - 使用 await 等待加载完成
	 * - 加载完成后，返回 TMap 命名空间
	 */
	load: () => Promise<TMap>
}

type InitOptions = TMapLoaderConfigOptions & {
	/**
	 * 全局地图选项
	 */
	globalMapOptions?: GlobalMapOptions
}

type GlobalMapOptions = Record<string, any>

declare module '@zhanglingqi98/vue-tmap' {
	import { PluginFunction } from 'vue'

	/**
	 * 腾讯地图 SDK 加载器
	 *
	 * - 可通过 `load()` 方法加载腾讯地图 SDK
	 */
	export const TMapLoader: ITMapLoader

	/**
	 * 腾讯地图管理器
	 */
	export default class TMapManager {
		/**
		 * 腾讯地图 SDK 加载器
		 *
		 * - 可通过 `load()` 方法加载腾讯地图 SDK
		 */
		static readonly TMapLoader: ITMapLoader
		/**
		 * 全局地图选项
		 */
		static readonly globalMapOptions: GlobalMapOptions
		/**
		 * 腾讯地图管理器版本号
		 */
		static readonly version: string
		/**
		 * 安装腾讯地图组件，提供给 Vue 安装，注册组件
		 */
		static install: PluginFunction<void>
		/**
		 * 初始化腾讯地图 SDK，加载地图脚本
		 *
		 * @param options 腾讯地图 SDK 加载器配置项
		 */
		static initTMap(options: InitOptions): Promise<TMap>
		/**
		 * 把业务坐标转换成腾讯地图 LatLng
		 */
		static toLatLng(TMap: TMap, position: any): any
		/**
		 * 把坐标转换成业务层沿用的 { lng, lat }
		 */
		static toLngLat(position: any): { lng: number; lat: number } | null
		/**
		 * 从多边形覆盖物中读取路径点
		 */
		static getPolygonPath(
			polygon: any
		): Array<{ lng: number; lat: number }>
	}

	export function toLatLng(TMap: TMap, position: any): any
	export function toLngLat(
		position: any
	): { lng: number; lat: number } | null
	export function getPolygonPath(
		polygon: any
	): Array<{ lng: number; lat: number }>
}
