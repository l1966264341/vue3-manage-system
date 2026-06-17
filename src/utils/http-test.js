import axios from 'axios'

// axios
//   .get('https://jsonplaceholder.typicode.com/posts')
//   .then(res => {
//     console.log('成功:', res)
//     console.log('chenggong')
//   })
//   .catch(err => {
//     console.log('err:', err)
//     console.log('shibai')
//   })

const axiosGet = async () => {
  try {
    const res = await axios.get('https://jsonplaceholder.typicode.com/posts')
    console.log(res.data) // data status headers config
    console.log('chenggong')
  } catch (err) {
    console.log(err)
    console.log('shibai')
  }
}
axiosGet()
