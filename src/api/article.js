import http from '@/utils/http-request'
export const articleChannelListService = () => {
  return http.get('/my/cate/list')
}

// 文章操作
export const articleAddChannelService = data => http.post('/my/cate/add', data)

export const articleEditChannelService = data => http.put('/my/cate/info', data)

export const articleDelChannelService = id =>
  http.delete('/my/cate/del', {
    params: { id },
  })

export const articleGetListService = params => http.get('/my/article/list', { params })
