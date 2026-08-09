import http from '@/utils/http-request'

// 文章操作
// 获取分类
export const articleGetChannelService = () => http.get('/my/cate/list')
// 添加分类
export const articleAddChannelService = data => http.post('/my/cate/add', data)
// 编辑分类
export const articleEditChannelService = data => http.put('/my/cate/info', data)
// 删除分类
export const articleDelChannelService = id =>
  http.delete('/my/cate/del', {
    params: { id },
  })

// 获取文章列表
export const articleGetListService = params =>
  http.get('/my/article/list', { params })

// 文章发布
export const articlePublishService = data => http.post('/my/article/add', data)

// 获取文章详情
export const articleGetInfoService = id =>
  http.get('my/article/info', { params: { id } })
// 编辑文章详情
export const articleEditInfoService = data => http.put('my/article/info', data)
// 删除具体文章
export const artDelService = id =>
  http.delete('my/article/info', { params: { id } })
