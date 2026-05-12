import fs from 'fs-extra'
import { dirname, relative, resolve } from 'path'
import { OpenRouter } from '@openrouter/sdk';
import createLogger from 'progress-estimator'

import type {
	EmbeddingClient,
	EmbeddingResult,
	IndexChunk,
	IndexMarkdownOptions,
	IndexWriteResult,
	KnowledgeBaseChunkRecord,
	KnowledgeBaseManifest,
	OpenAIEmbeddingClientOptions
} from '@/types'
import consola from 'consola';

function ensureLf(text: string) {
	return text.replace(/\r\n/g, '\n')
}

function clampTextForEmbedding(text: string, maxChars: number) {
	const normalized = ensureLf(text).trim()
	if (normalized.length <= maxChars) return normalized
	return normalized.slice(0, maxChars)
}

export function chunkMarkdown(
	markdown: string,
	options: IndexMarkdownOptions & { sourcePath: string }
): IndexChunk[] {
	const maxChars = options.maxChars ?? 2000
	const overlapChars = options.overlapChars ?? 200
	const keepCodeBlocks = options.keepCodeBlocks ?? true

	let text = ensureLf(markdown)
	if (!keepCodeBlocks) {
		// 粗略移除 fenced code blocks
		text = text.replace(/```[\s\S]*?```/g, '')
	}

	const paragraphs = text
		.split(/\n{2,}/g)
		.map((p) => p.trim())
		.filter(Boolean)

	const chunks: IndexChunk[] = []
	let buffer = ''
	let chunkIndex = 0

	function pushChunk(raw: string) {
		const chunkText = raw.trim()
		if (!chunkText) return
		chunks.push({
			id: `${options.sourcePath}#${chunkIndex}`,
			sourcePath: options.sourcePath,
			text: chunkText,
			index: chunkIndex
		})
		chunkIndex += 1
	}

	for (const p of paragraphs) {
		const next = buffer ? `${buffer}\n\n${p}` : p
		if (next.length <= maxChars) {
			buffer = next
			continue
		}

		// 当前段落加进去会超，先推出现有 buffer
		pushChunk(buffer)

		// overlap：取上一个 chunk 末尾 overlapChars 作为下一块的前缀
		const overlapPrefix = buffer
			? buffer.slice(Math.max(0, buffer.length - overlapChars)).trim()
			: ''
		buffer = overlapPrefix ? `${overlapPrefix}\n\n${p}` : p

		// 如果单段落本身就超长，做硬切
		while (buffer.length > maxChars) {
			pushChunk(buffer.slice(0, maxChars))
			buffer = buffer.slice(Math.max(0, maxChars - overlapChars))
		}
	}

	pushChunk(buffer)
	return chunks
}

export async function collectMarkdownFiles(inputPath: string): Promise<string[]> {
  const stat = await fs.stat(inputPath)
  if (stat.isFile()) return [inputPath]
  if (!stat.isDirectory()) return []

  const result: string[] = []
  const entries = await fs.readdir(inputPath, { withFileTypes: true })
  for (const entry of entries) {
    const full = resolve(inputPath, entry.name)
    if (entry.isDirectory()) {
      result.push(...(await collectMarkdownFiles(full)))
      continue
    }
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      result.push(full)
    }
  }
  return result
}

export function createOpenAIEmbeddingClient(options: OpenAIEmbeddingClientOptions): EmbeddingClient {
	const openRouter = new OpenRouter({
		apiKey: options.apiKey,
	});

	return {
		async embedText(input: string): Promise<EmbeddingResult> {
			const safe = clampTextForEmbedding(input, 12000)
			try {
				const res = await openRouter.embeddings.generate({
					requestBody: {
						model: options.model,
						input: safe,
						encodingFormat: 'float'
					}
				})
				if (typeof res === 'string') {
					throw new Error(`Embedding 返回为字符串（非对象），无法读取 data内容片段：${res.slice(0, 200)}`)
				}

				const first = res.data?.[0]?.embedding
				if (!first) {
					throw new Error('Embedding 请求成功但返回为空。')
				}
				if (typeof first === 'string') {
					throw new Error('Embedding 返回为 base64 字符串，无法转换为向量。请使用 encodingFormat=float。')
				}

				return { embedding: Float32Array.from(first), raw: res }
			} catch (err) {
				const message = err instanceof Error ? err.message : String(err)
                throw new Error(`Embedding 请求失败：${message}`)
			}
		}
	}
}

export async function writeKnowledgeBase(options: {
	outDir: string
	manifest: KnowledgeBaseManifest
	vectors: Float32Array[]
	embeddingModel: string
}): Promise<IndexWriteResult> {
	const outDir = resolve(options.outDir)
	await fs.ensureDir(outDir)

	if (options.vectors.length !== options.manifest.chunks.length) {
		throw new Error('chunks 与 vectors 数量不一致。')
	}

	const dimension = options.vectors[0]?.length ?? 0
	if (!dimension) {
		throw new Error('没有可写出的向量（dimension=0）。')
	}

	for (const v of options.vectors) {
		if (v.length !== dimension) throw new Error('向量维度不一致。')
	}

	const vectorsFlat = new Float32Array(options.vectors.length * dimension)
	for (let i = 0; i < options.vectors.length; i += 1) {
		vectorsFlat.set(options.vectors[i], i * dimension)
	}

	const manifest: KnowledgeBaseManifest = {
		...options.manifest,
		embedding: {
			...options.manifest.embedding,
			model: options.embeddingModel,
			dimension
		}
	}

	const manifestPath = resolve(outDir, 'manifest.json')
	const vectorsPath = resolve(outDir, 'vectors.bin')

	await fs.writeJson(manifestPath, manifest, { spaces: 2 })
	await fs.ensureDir(dirname(vectorsPath))
	await fs.writeFile(vectorsPath, Buffer.from(vectorsFlat.buffer))

	return {
		manifestPath,
		vectorsPath,
		chunkCount: options.vectors.length,
		dimension
	}
}

// 解决windows路径分隔符问题，保持输出路径为 posix 格式
export function toRelPosix(from: string, to: string) {
	return relative(from, to).split('\\').join('/')
}

// 知识库切片和向量化处理
export async function handleChunkAndIndex(files: string[], embeddingClient: EmbeddingClient, options: IndexMarkdownOptions){
  const chunks: KnowledgeBaseChunkRecord[] = []
	const vectors: Float32Array[] = []
	let dimension = 0

  const cwd = resolve(options.cwd || process.cwd())

	for (const filePath of files) {
		const relPath = toRelPosix(cwd, filePath)
		const content = await fs.readFile(filePath, 'utf8')
		const fileChunks = chunkMarkdown(content, {
			sourcePath: relPath,
			maxChars: options.maxChars,
			overlapChars: options.overlapChars,
			keepCodeBlocks: options.keepCodeBlocks
		})

		consola.info(`${relPath} -> ${fileChunks.length} chunks`)
		for (const c of fileChunks) {
			const res = await embeddingClient.embedText(c.text)
			if (!dimension) dimension = res.embedding.length
			if (dimension !== res.embedding.length) {
				throw new Error('Embedding 维度不一致，无法写出知识库。')
			}
			chunks.push({
				id: c.id,
				sourcePath: c.sourcePath,
				index: c.index,
				text: c.text
			})
			vectors.push(res.embedding)
		}
	}
  return { chunks, vectors, dimension }
}

export function awaitBuildKnoBase(){
  const writeLogger = createLogger({
    spinner: {
      interval: 140,
      frames: ['📚', '⚙️ ']
    }
  })
  return writeLogger
}