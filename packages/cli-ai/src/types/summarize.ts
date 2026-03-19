export type SummarizeTarget = 'generic'

export interface SummarizeRequest {
	content: string
	target: SummarizeTarget
	language?: 'zh-CN' | 'en-US'
}

export interface SummarizeResult {
	summary: string
	raw?: unknown
}

export interface AiClient {
	summarize(request: SummarizeRequest): Promise<SummarizeResult>
}

export interface OpenAICompatibleClientOptions {
	apiKey: string
	baseUrl?: string
	model?: string
	timeoutMs?: number
}
