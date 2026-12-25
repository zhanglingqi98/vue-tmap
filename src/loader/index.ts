import CONSTANTS from '../CONSTANTS'

class Loader implements ITMapLoader {
	#key = ''
	#version = ''
	#libraries: Array<string> = []
	#callbackName = ''
	#isSdkLoaded = false
	#isSdkLoading = false
	#callbacks: Array<() => void> = []
	/**
	 * 获取当前配置的腾讯地图密钥。
	 * @returns 密钥字符串
	 */
	get key() {
		return this.#key
	}
	/**
	 * 获取当前 SDK 版本号。
	 * @returns 版本号
	 */
	get version() {
		return this.#version
	}
	/**
	 * 获取当前加载的附加库列表。
	 * @returns 附加库名称数组
	 */
	get libraries() {
		return this.#libraries
	}
	/**
	 * 拼装腾讯地图 SDK 脚本地址。
	 * @returns 完整脚本 URL
	 */
	get sdkUrl() {
		const libraries = this.libraries.length
			? this.libraries
			: CONSTANTS.DEFAULT_LIBRARIES
		const version = this.version || CONSTANTS.DEFAULT_VERSION

		return `${CONSTANTS.SDK_URL}?v=${version}&key=${
			this.key
		}&libraries=${libraries.join(',')}&callback=${this.callbackName}`
	}
	/**
	 * 获取异步加载完成后的全局回调函数名。
	 * @returns 回调函数名
	 */
	get callbackName() {
		return this.#callbackName
	}
	/**
	 * 判断 SDK 是否已经加载完成。
	 * @returns 是否已加载
	 */
	get isSdkLoaded() {
		return this.#isSdkLoaded
	}
	/**
	 * 判断 SDK 是否正在加载。
	 * @returns 是否加载中
	 */
	get isSdkLoading() {
		return this.#isSdkLoading
	}
	/**
	 * 获取等待 SDK 加载完成的回调队列。
	 * @returns 回调函数数组
	 */
	get callbacks() {
		return this.#callbacks
	}
	/**
	 * 初始化加载器内部状态。
	 */
	constructor() {
		this.#callbackName = `${CONSTANTS.CALLBACK_NAME}_${Date.now()}`
		this.#isSdkLoaded = false
		this.#isSdkLoading = false
		this.#version = CONSTANTS.DEFAULT_VERSION
		this.#libraries = [...CONSTANTS.DEFAULT_LIBRARIES]
	}
	/**
	 * 写入 SDK 加载配置。
	 * @param options 密钥、版本和附加库
	 */
	config(
		{
			key = '',
			version = CONSTANTS.DEFAULT_VERSION,
			libraries = CONSTANTS.DEFAULT_LIBRARIES
		} = {} as TMapLoaderConfigOptions
	) {
		this.#key = key
		this.#version = version || CONSTANTS.DEFAULT_VERSION
		this.#libraries =
			libraries && libraries.length
				? libraries
				: [...CONSTANTS.DEFAULT_LIBRARIES]
	}
	/**
	 * 异步加载腾讯地图 SDK。
	 * 已加载时直接返回 TMap；加载中则进入等待队列。
	 * @returns Promise，完成后得到 TMap 命名空间
	 */
	async load() {
		// 1. 已加载完成时直接返回全局 TMap
		if (this.isSdkLoaded) return (window as any).TMap

		// 2. 正在加载时把后续调用放入等待队列
		if (this.isSdkLoading)
			return new Promise(resolve => {
				this.callbacks.push(() => {
					resolve((window as any).TMap)
				})
			})

		return new Promise(resolve => {
			this.#isSdkLoading = true
			;(window as any)[this.callbackName] = () => {
				this.#isSdkLoaded = true
				this.#isSdkLoading = false

				delete (window as any)[this.callbackName]
				resolve((window as any).TMap)

				this.#callbacks.forEach(callback => {
					callback && callback()
				})

				this.#callbacks = []
			}

			// 3. 动态插入 script 标签开始加载
			this.loadScript(this.sdkUrl)
		})
	}
	/**
	 * 动态创建 script 标签加载远程脚本。
	 * @param url 脚本地址
	 * @param callback 脚本 load 事件回调
	 */
	private loadScript(url: string, callback?: () => void) {
		const el_script = document.createElement(
			'script'
		) as HTMLScriptElement & {
			attachEvent?: (event: string, handler: () => void) => void
		}
		el_script.charset = 'utf-8'
		el_script.src = url

		if (el_script.addEventListener) {
			el_script.addEventListener('load', () => {
				callback && callback()
			})
		} else if (el_script.attachEvent) {
			el_script.attachEvent('onreadystatechange', () => {
				const target = window.event!.srcElement as any
				if (target.readyState == 'loaded') {
					callback && callback()
				}
			})
		}
		document.head.appendChild(el_script)
	}
}

export default new Loader()
