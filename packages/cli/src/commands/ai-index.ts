import { defineCommand } from 'citty'
import { resolve } from 'path'
import { loadAiPlugin } from '../utils/ai-plugin.js'

function pickNumberArg(value: unknown, fallback?: number) {
	if (typeof value === 'number') return value
	if (typeof value === 'string' && value.trim() && !Number.isNaN(Number(value))) return Number(value)
	if (Array.isArray(value) && typeof value[0] === 'string' && value[0].trim() && !Number.isNaN(Number(value[0]))) {
		return Number(value[0])
	}
	return fallback
}

export default defineCommand({
	meta: {
		name: 'index',
		description: '将 Markdown 文档构建为本地可检索知识库（manifest + vectors.bin）'
	},
	args: {
		cwd: {
			type: 'string',
			description: '命令执行目录（用于解析 input/out 路径）',
			default: '.'
		},
		input: {
			type: 'string',
			description: '输入 Markdown 文件或目录（递归扫描 .md）',
      default: 'docs'
		},
		out: {
			type: 'string',
			description: '输出目录',
			default: 'public/kb'
		},
		maxChars: {
			type: 'string',
			description: '每个 chunk 的最大字符数（粗略控制）',
			default: '2000'
		},
		overlapChars: {
			type: 'string',
			description: 'chunk 之间重叠字符数',
			default: '200'
		},
		keepCodeBlocks: {
			type: 'boolean',
			description: '是否保留代码块',
			default: true
		},
		install: {
			type: 'boolean',
			description: '未安装 AI 插件时是否自动安装',
			default: true
		}
	},
	async run({ args }) {
		const cwdInput = args.cwd
		const cwd = resolve(cwdInput)
		const input = args.input
		const out = args.out
		const maxChars = pickNumberArg(args.maxChars, 2000)
		const overlapChars = pickNumberArg(args.overlapChars, 200)

		const plugin = await loadAiPlugin({ cwd, autoInstall: Boolean(args.install) })
		if (!plugin || typeof plugin.indexFromPath !== 'function') {
			throw new Error('AI 插件未提供 indexFromPath，请升级 @knowledge-base/cli-ai。')
		}

		await plugin.indexFromPath({
			cwd,
			input,
			outDir: out,
			maxChars,
			overlapChars,
			keepCodeBlocks: Boolean(args.keepCodeBlocks)
		})
	}
})
