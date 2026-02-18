import http from '@/utils/http-request'
export const userRegisterService = ({ username, password, repassword }) => {
  return http.post('api/reg', { username, password, repassword })
}
