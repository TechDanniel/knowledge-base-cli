
import { defineCommand } from 'citty'
import { consola } from 'consola'
import boxen from 'boxen'
import { drawLogo } from '../utils/index.js'

function charDisplayWidth(ch: string) {
	return /[\u1100-\u115F\u2E80-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE10-\uFE19\uFE30-\uFE6F\uFF00-\uFF60\uFFE0-\uFFE6]/.test(ch)
		? 2
		: 1
}

function stringDisplayWidth(input: string) {
	let width = 0
	for (const ch of input) width += charDisplayWidth(ch)
	return width
}

function padRightDisplay(input: string, targetWidth: number) {
	const current = stringDisplayWidth(input)
	if (current >= targetWidth) return input
	return input + ' '.repeat(targetWidth - current)
}

type HelpRow = { cmd: string; desc: string }

function formatRows(rows: HelpRow[]) {
	const cmdWidth = rows.reduce((max, row) => Math.max(max, stringDisplayWidth(row.cmd)), 0)
	return rows.map((row) => `  ${padRightDisplay(row.cmd, cmdWidth)}  ${row.desc}`).join('\n')
}

export default defineCommand({
	meta: {
		name: 'help',
		description: '显示帮助信息'
	},
	async run() {
		drawLogo()

		const commands: HelpRow[] = [
			{ cmd: 'init', desc: '快速构建一个知识库项目' },
			{ cmd: 'ai <subcommand>', desc: 'AI 能力（通过可选插件提供）' },
			{ cmd: 'help', desc: '显示帮助信息' }
		]

		const aiCommands: HelpRow[] = [
			{ cmd: 'ai summarize', desc: '为 Markdown 文档生成摘要' },
			{ cmd: 'ai index', desc: '将 Markdown 文档构建为本地可检索知识库（manifest + vectors.bin）' }
		]

		const examples = [
			'knowledge-base init',
			'knowledge-base ai summarize --cwd . --file docs/guide/index.md --target generic',
			'knowledge-base ai index --cwd . --input docs --out kb',
			'knowledge-base help'
		]

		const content = [
			'用法:',
			'  knowledge-base <command> [options]',
			'',
			'命令:',
			formatRows(commands),
			'',
			'AI 子命令:',
			formatRows(aiCommands),
			'',
			'提示:',
			'  查看某个命令的参数说明：knowledge-base <command> --help',
			'  查看 AI 子命令帮助：knowledge-base ai --help',
			'',
			'示例:',
			examples.map((v) => `  ${v}`).join('\n')
		].join('\n')

		consola.log('')
		consola.log(
			boxen(content, {
				padding: 1,
				margin: 0,
				borderStyle: 'round',
				borderColor: 'yellow'
			})
		)
	}
})

