import Vue from 'vue'
import App from './App.vue'
import VueTMap from '@/index'

Vue.config.productionTip = false

Vue.use(VueTMap)

VueTMap.initTMap({
	// 腾讯位置服务密钥，请替换成自己的 Key
	key: 'OB4BZ-D4W3U-B7VVO-4PJWW-6TKDJ-WPB77',
	version: '1.exp',
	libraries: ['service', 'visualization'],
	globalMapOptions: {
		center: [118.369659, 31.312356],
		zoom: 12,
		viewMode: '2D'
	}
})

new Vue({
	render: h => h(App)
}).$mount('#app')
