import { consola } from 'consola'
import fs from 'fs-extra'
import { resolve } from 'path'
import {
	createOpenAICompatibleClient,
	upsertSummaryBlock,
	createOpenAIEmbeddingClient,
	writeKnowledgeBase
} from '@/utils'
import { awaitModel, awaitWrite } from './utils/summarize'
import { awaitBuildKnoBase, collectMarkdownFiles, handleChunkAndIndex, toRelPosix } from './utils/indexing'

export async function summarizeFromFile(options: { cwd: string; file: string; target: string }) {
	const cwd = resolve(options.cwd)
	const filePath = resolve(cwd, options.file)

	if (!(await fs.pathExists(filePath))) {
		throw new Error(`文件不存在：${filePath}`)
	}

	const apiKey = process.env.OPENROUTER_API_KEY
	if (!apiKey) {
		throw new Error('缺少环境变量 OPENROUTER_API_KEY，无法调用 AI 摘要服务。')
	}

	const model = process.env.OPENROUTER_MODEL

  if(!model) {
    throw new Error('缺少环境变量 OPENROUTER_MODEL，无法调用 AI 摘要服务。')
  }

	const content = await fs.readFile(filePath, 'utf8')
	const client = createOpenAICompatibleClient({ apiKey, model })

  const ModelLogger = awaitModel()
  const writeLogger = awaitWrite()

	let result: Awaited<ReturnType<typeof client.summarize>>
	try {
		result = await ModelLogger(
			client.summarize({
				content,
				target: options.target === 'generic' ? 'generic' : 'generic'
			}),
			'等待大模型生成摘要耗时：',
			{ estimate: 12000 }
		)
	} catch (e) {
		consola.error('摘要生成失败，请检查网络、API Key、模型配置是否正确。error:', e)
		throw e
	}

	const updated = upsertSummaryBlock(content, result.summary)
	try {
		await writeLogger(fs.writeFile(filePath, updated, 'utf8'), '正在写入文件耗时：', {
			estimate: 800
		})
	} catch (e) {
		consola.error('写入文件失败，请检查文件权限或磁盘状态。error:', e)
		throw e
	}

	consola.success('摘要已写入文档开头')
}

export async function indexFromPath(options: {
	cwd: string
	input: string
	outDir: string
	maxChars?: number
	overlapChars?: number
	keepCodeBlocks?: boolean
}) {
	const cwd = resolve(options.cwd)
	const inputPath = resolve(cwd, options.input)
	const outDir = resolve(cwd, options.outDir)

	if (!(await fs.pathExists(inputPath))) {
		throw new Error(`输入路径不存在：${inputPath}`)
	}

	const apiKey = process.env.OPENROUTER_API_KEY
	const embeddingModel =
		process.env.OPENROUTER_EMBEDDING_MODEL
  
  if (!apiKey) {
    throw new Error('缺少环境变量 OPENROUTER_API_KEY，无法调用 AI 向量化服务。')
  }
  if (!embeddingModel) {
    throw new Error('缺少环境变量 OPENROUTER_EMBEDDING_MODEL，无法调用 AI 向量化服务。')
  }

	const embeddingClient = createOpenAIEmbeddingClient({
		apiKey: apiKey!,
		model: embeddingModel
	})
	
	const files = await collectMarkdownFiles(inputPath)
	if (files.length === 0) {
		throw new Error('未找到任何 Markdown 文件（.md）。')
	}

	consola.info(`已发现 ${files.length} 个 Markdown 文件，开始构建知识库...`)

  const buildLogger = awaitBuildKnoBase()
	let result: Awaited<ReturnType<typeof writeKnowledgeBase>>
	try {
		result = await buildLogger(
			(async () => {
				const { chunks, vectors, dimension } = await handleChunkAndIndex(
					files,
					embeddingClient,
					options
				)

				const manifest = {
					version: 1 as const,
					createdAt: new Date().toISOString(),
					embedding: {
						model: embeddingModel,
						dimension
					},
					chunks
				}

				return writeKnowledgeBase({
					outDir,
					manifest,
					vectors,
					embeddingModel
				})
			})(),
			'正在构建知识库，耗时：',
			{ estimate: 60000 }
		)
	} catch (e) {
		consola.error(
			'构建知识库失败，请检查网络、API Key、模型配置是否正确，或磁盘权限/空间是否足够。error:',
			e
		)
		throw e
	}

	consola.success(
		`知识库已生成：${result.chunkCount} chunks, dim=${result.dimension}\nmanifest: ${result.manifestPath}\nvectors: ${result.vectorsPath}`
	)
}