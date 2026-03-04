import http from '@/utils/http-request'
export const articleChannelListService = () => {
  return http.get('/my/cate/list')
}

// 文章操作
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
export const articleGetListService = params => http.get('/my/article/list', { params })

// 文章发布
export const articlePublishService = data => http.post('/my/article/add', data)
