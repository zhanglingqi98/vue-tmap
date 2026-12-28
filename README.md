# vue-tmap

> 一款支持 Vue.js 2.x 版本的腾讯地图插件

`vue-tmap` 是一款适用于 `vue2` 的腾讯地图插件。

`vue-tmap` 封装了常用的腾讯地图覆盖物组件，方便在 `Vue` 项目内使用。同时内置了腾讯地图 JavaScript API GL 加载器，可以手动加载腾讯地图。

## 安装

### npm

```
npm install -S git@github.com:zhanglingqi98/vue-tmap.git
```

### yarn

```bash
yarn add git@github.com:zhanglingqi98/vue-tmap.git
```

## 使用

### 引入

在 vue 实例化 `main.js` 中使用它

```javascript
import Vue from 'vue'
import App from './App.vue'
import router from './router'
import store from './store'
import VueTMap from '@zhanglingqi98/vue-tmap'

Vue.config.productionTip = false

// 安装
Vue.use(VueTMap)

// 加载腾讯地图
VueTMap.initTMap({
    // 腾讯位置服务密钥
    key: 'key',
    // SDK 版本
    version: '1.exp',
    // 附加库，地点搜索需要 service，海量点需要 visualization
    libraries: ['service', 'visualization'],
    globalMapOptions: {
        // 全局腾讯地图参数
        // center 支持 [lng, lat]
        center: [118.369659, 31.312356],
        zoom: 12
    }
})

new Vue({
    router,
    store,
    render: h => h(App)
}).$mount('#app')
```

### 组件

- `VTMap`：地图容器，初始化完成后通过 `@init` 抛出 `tMap` 和 `TMap`
  - `mapMode="road"`：公路地图，矢量底图并显示路网，作为路线图
  - `mapMode="water"`：水路地图，浅色矢量底图，保留水系和地名，隐藏道路、铁路等冗余线路
- `VTMapMarker`：点标记，支持默认图标和自定义插槽
- `VTMapPolygon`：多边形
- `VTMapMassMarks`：海量点 / 散点图
- `VTMapPlaceSearchInput`：地点关键词输入提示

坐标约定：组件入参继续支持 `[经度, 纬度]`，内部会转换成腾讯地图的 `LatLng(纬度, 经度)`。

## 密钥说明

请在 [腾讯位置服务控制台](https://lbs.qq.com/dev/console/application/mine) 创建 JavaScript API GL 密钥，并替换示例中的 `key`。

地点搜索依赖 `service` 附加库，对应 Key 需要开启 WebService API。海量点依赖 `visualization` 附加库。
