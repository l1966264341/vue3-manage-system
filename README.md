## [AI可视化文章管理平台](https://github.com/l1966264341/vue3-manage-system)

##### 项目概述：

基于 Vue3 的管理平台，实现文章分类、发布管理、用户中心等核心模块，用Echarts对文章数据可视化，支持本地模拟数据 csv 下载，同时可调用 DeepSeek API 智能分析文章数据。

##### 技术栈：

Vue 3 + Vite + Element Plus + Pinia + Vue Router + Echarts + Axios + Scss

##### 项目启动方式

先用 `node` 安装依赖：

```sh
npm install
```

复制 `.env.local.example` 为 `.env.local`，并填入自己的 Key：

```sh
DEEPSEEK_API_KEY=你的 DeepSeek API Key
AI_PROXY_PORT=8787
```

启动 Vite 和 AI 代理：

```sh
npm run dev       只启动 Vite（若只启动此项，智能分析数据时页面会提示代理未配置）
npm run ai:proxy  单独启动 AI 代理
```

如果嫌麻烦可以一行同时启动：

```sh
npm run dev:ai
```

访问 `http://localhost:5173`。

##### 项目截图

文章编辑：

<img title="" src="./public/readme1.png" alt="readme1.png" width="591">

数据可视化：

<img title="" src="./public/readme2.png" alt="readme2.png" width="595">

智能分析：

![readme3.png](./public/readme3.png)
