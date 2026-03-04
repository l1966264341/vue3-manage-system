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

// 更新用户信息
export const userUpdateInfoService = ({ id, nickname, email }) =>
  http.put('/my/userinfo', { id, nickname, email })
// 上传头像
export const userUploadAvatarService = avatar => http.patch('/my/update/avatar', { avatar })
// 更换密码
export const userUpdatePassService = ({ old_pwd, new_pwd, re_pwd }) =>
  http.patch('/my/updatepwd', { old_pwd, new_pwd, re_pwd })
