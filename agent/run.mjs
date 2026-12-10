import { runAgent } from './agent.mjs'

const question =
  process.argv.slice(2).join(' ') ||
  '找出浏览量最高的 3 篇文章，并说明哪个分类整体表现最好。'

console.log(`问题：${question}\n`)

const result = await runAgent(question)

console.log('=== 回答 ===')
console.log(result.answer)
console.log(`\n=== Trace（${result.steps} 步）===`)
console.table(result.trace)
