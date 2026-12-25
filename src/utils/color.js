/**
 * 将颜色与透明度合成为 rgba 字符串。
 * 支持 #RGB、#RRGGBB、rgb()、rgba()。
 * @param {string} color 原始颜色
 * @param {number|string} opacity 透明度，取值 0~1
 * @returns {string} 处理后的颜色
 */
export function withOpacity(color, opacity) {
	// 1. 无颜色或透明度为空时保持原值
	if (!color) return color
	if (opacity == null || opacity === '') return color

	const alpha = Number(opacity)

	// 2. 透明度为 1 或非法值时保持原值
	if (Number.isNaN(alpha) || alpha === 1) return color

	// 3. 已是 rgba 时替换末尾透明度
	if (color.indexOf('rgba(') === 0) {
		return color.replace(/rgba\(([^)]+)\)/, (match, body) => {
			const parts = body.split(',').map(item => item.trim())
			return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`
		})
	}

	// 4. rgb 转 rgba
	if (color.indexOf('rgb(') === 0) {
		return color.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`)
	}

	// 5. 解析十六进制颜色
	let hex = color.replace('#', '')
	if (hex.length === 3) {
		hex = hex
			.split('')
			.map(item => item + item)
			.join('')
	}

	if (hex.length !== 6) return color

	const r = parseInt(hex.slice(0, 2), 16)
	const g = parseInt(hex.slice(2, 4), 16)
	const b = parseInt(hex.slice(4, 6), 16)

	return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
