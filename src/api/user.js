import http from '@/utils/http-request'
// 注册
export const userRegisterService = ({ username, password, repassword }) => {
  return http.post('api/reg', { username, password, repassword })
}
// 登录
export const userLoginService = ({ username, password }) => {
  return http.post('api/login', { username, password })
}

// 用户信息获取
export const userGetInfoService = () => {
  return http.get('/my/userinfo')
}
