import { consola } from 'consola'
import fs from 'fs-extra'
import { resolve } from 'path'
import { createOpenAICompatibleClient,upsertSummaryBlock } from '@/utils'

export async function summarizeFromFile(options: { cwd: string; file: string; target: string }) {
	const cwd = resolve(options.cwd)
	const filePath = resolve(cwd, options.file)

	if (!(await fs.pathExists(filePath))) {
		throw new Error(`文件不存在：${filePath}`)
	}

	const apiKey = process.env.OPENAI_API_KEY
	if (!apiKey) {
		throw new Error('缺少环境变量 OPENAI_API_KEY，无法调用 AI 摘要服务。')
	}

	const baseUrl = 'https://api.ikuncode.cc/v1'
	const model = process.env.OPENAI_MODEL || 'gpt-5.3-codex'

	const content = await fs.readFile(filePath, 'utf8')
	const client = createOpenAICompatibleClient({ apiKey, baseUrl, model })
	const result = await client.summarize({
		content,
		target: options.target === 'generic' ? 'generic' : 'generic',
		language: 'zh-CN'
	})

	const updated = upsertSummaryBlock(content, result.summary)
	await fs.writeFile(filePath, updated, 'utf8')

	consola.success('摘要已写入文档开头')
}