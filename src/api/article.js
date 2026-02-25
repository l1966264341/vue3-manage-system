import http from '@/utils/http-request'
export const articleChannelListService = () => {
  return http.get('/my/cate/list')
}
