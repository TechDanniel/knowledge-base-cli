
import { defineCommand } from 'citty'
import { consola } from 'consola'
import { drawLogo } from '../utils/index.js'

export default defineCommand({
	meta: {
		name: 'help',
		description: '显示帮助信息'
	},
	async run() {
		drawLogo()

		consola.log('')
		consola.log('用法:')
		consola.log('  knowledge-base <command> [options]')
		consola.log('')
		consola.log('命令:')
		consola.log('  init               快速构建一个知识库项目')
		consola.log('  ai summarize        为 Markdown 文档生成摘要')
		consola.log('  help               显示帮助信息')
		consola.log('')
		consola.log('示例:')
		consola.log('  knowledge-base init')
		consola.log('  knowledge-base ai summarize --cwd . --file docs/guide/index.md --target generic')
	}
})

