/**
 * 将多种坐标格式转换为腾讯地图 LatLng（纬度在前、经度在后）。
 * 兼容 [lng, lat]、{ lng, lat }、{ lat, lng } 以及已有 LatLng 实例。
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @param {Array|object} position 原始坐标
 * @returns {object|null} TMap.LatLng 实例，无法识别时返回 null
 */
export function toLatLng(TMap, position) {
	// 1. 空值直接返回
	if (!position || !TMap) return null

	// 2. 已经是 LatLng 实例时直接复用
	if (position instanceof TMap.LatLng) return position

	// 3. 兼容带 getLat / getLng 的坐标对象
	if (
		typeof position.getLat === 'function' &&
		typeof position.getLng === 'function'
	) {
		return new TMap.LatLng(position.getLat(), position.getLng())
	}

	// 4. 数组默认按 [经度, 纬度] 解析
	if (Array.isArray(position) && position.length >= 2) {
		return new TMap.LatLng(Number(position[1]), Number(position[0]))
	}

	// 5. 对象同时带 lat / lng 时按腾讯地图字段读取
	if (position.lat != null && position.lng != null) {
		return new TMap.LatLng(Number(position.lat), Number(position.lng))
	}

	return null
}

/**
 * 将坐标转换成业务层沿用的 { lng, lat } 对象。
 * @param {Array|object} position 原始坐标或 LatLng
 * @returns {{ lng: number, lat: number }|null} 统一坐标对象
 */
export function toLngLat(position) {
	// 1. 空值直接返回
	if (!position) return null

	// 2. 数组按 [经度, 纬度] 解析
	if (Array.isArray(position) && position.length >= 2) {
		return {
			lng: Number(position[0]),
			lat: Number(position[1])
		}
	}

	// 3. LatLng 优先走 getter
	if (
		typeof position.getLat === 'function' &&
		typeof position.getLng === 'function'
	) {
		return {
			lng: position.getLng(),
			lat: position.getLat()
		}
	}

	// 4. 普通对象读取 lng / lat
	if (position.lat != null && position.lng != null) {
		return {
			lng: Number(position.lng),
			lat: Number(position.lat)
		}
	}

	return null
}

/**
 * 将坐标转换为 [经度, 纬度] 数组，便于业务层继续使用原有数据结构。
 * @param {Array|object} position 原始坐标或 LatLng
 * @returns {Array|null} [lng, lat]，无法识别时返回 null
 */
export function toLngLatArray(position) {
	// 1. 空值直接返回
	if (!position) return null

	// 2. 数组按 [经度, 纬度] 返回
	if (Array.isArray(position) && position.length >= 2) {
		return [Number(position[0]), Number(position[1])]
	}

	// 3. LatLng 优先走 getter
	if (
		typeof position.getLat === 'function' &&
		typeof position.getLng === 'function'
	) {
		return [position.getLng(), position.getLat()]
	}

	// 4. 普通对象读取 lng / lat
	if (position.lat != null && position.lng != null) {
		return [Number(position.lng), Number(position.lat)]
	}

	return null
}

/**
 * 将多边形或折线路径转换为 LatLng 数组。
 * @param {object} TMap 腾讯地图 SDK 命名空间
 * @param {Array} path 路径点列表
 * @returns {Array} LatLng 数组
 */
export function toLatLngPath(TMap, path) {
	// 1. 非数组时返回空路径
	if (!Array.isArray(path)) return []

	// 2. 逐点转换并过滤无效坐标
	return path.map(point => toLatLng(TMap, point)).filter(Boolean)
}

/**
 * 将像素偏移转换为 { x, y }。
 * 兼容数组、{ x, y } 以及带 getX / getY 的 Pixel 对象。
 * @param {Array|object} offset 原始偏移
 * @returns {{ x: number, y: number }} 标准偏移
 */
export function toOffset(offset) {
	// 1. 空值使用零偏移
	if (!offset) return { x: 0, y: 0 }

	// 2. 数组按 [x, y] 解析
	if (Array.isArray(offset)) {
		return { x: Number(offset[0]) || 0, y: Number(offset[1]) || 0 }
	}

	// 3. 兼容 Pixel 对象
	if (
		typeof offset.getX === 'function' &&
		typeof offset.getY === 'function'
	) {
		return { x: offset.getX() || 0, y: offset.getY() || 0 }
	}

	return { x: Number(offset.x) || 0, y: Number(offset.y) || 0 }
}

/**
 * 从多边形覆盖物中读取业务侧路径。
 * @param {object} polygon 多边形覆盖物或编辑结果
 * @returns {Array<{ lng: number, lat: number }>} 路径点列表
 */
export function getPolygonPath(polygon) {
	// 1. 优先读取编辑器返回的 paths，其次读取 MultiPolygon 的 geometries（几何数据）
	const geometries =
		polygon && typeof polygon.getGeometries === 'function'
			? polygon.getGeometries()
			: polygon && polygon.geometries
	const rawPath =
		(polygon && polygon.paths) ||
		(geometries && geometries[0] && geometries[0].paths) ||
		[]

	const path = Array.isArray(rawPath[0]) ? rawPath[0] : rawPath

	// 2. 统一转成 { lng, lat }，方便原有保存逻辑继续使用
	return path.map(point => toLngLat(point)).filter(Boolean)
}
