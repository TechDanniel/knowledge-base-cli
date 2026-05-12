export interface IndexMarkdownOptions {
	/**
	 * 最大 chunk 字符数（粗略控制；不依赖 tokenizer）。
	 * 默认：2000
	 */
	maxChars?: number

	/**
	 * chunk 之间的重叠字符数（用于提升召回）。
	 * 默认：200
	 */
	overlapChars?: number

	/**
	 * 是否保留代码块；默认 true
	 */
	keepCodeBlocks?: boolean,
  cwd?: string
}

export interface IndexChunk {
	id: string
	sourcePath: string
	text: string
	index: number
}

export interface KnowledgeBaseChunkRecord {
	id: string
	sourcePath: string
	index: number
	text: string
}

export interface KnowledgeBaseManifest {
	version: 1
	createdAt: string
	embedding: {
		model: string
		dimension: number
	}
	chunks: KnowledgeBaseChunkRecord[]
}

export interface IndexWriteResult {
	manifestPath: string
	vectorsPath: string
	chunkCount: number
	dimension: number
}

export interface OpenAIEmbeddingClientOptions {
	apiKey: string
	baseUrl?: string
	model: string
	timeoutMs?: number
}

export interface LocalEmbeddingClientOptions {
	/**
	 * transformers.js 模型名（会在首次运行时自动下载）
	 * 默认：Xenova/all-MiniLM-L6-v2
	 */
	model?: string

	/**
	 * 依赖安装执行目录（默认：process.cwd()）。
	 * 当运行环境缺少 @xenova/transformers 时，会在此目录下执行安装。
	 */
	cwd?: string

	/**
	 * 未安装 @xenova/transformers 时是否自动安装；默认 true。
	 */
	autoInstall?: boolean
}

export interface EmbeddingResult {
	embedding: Float32Array
	raw?: unknown
}

export interface EmbeddingClient {
	embedText(input: string): Promise<EmbeddingResult>
}
