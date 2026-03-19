import type { 
    SummarizeRequest, 
    SummarizeTarget,
    SummarizeResult, 
    AiClient,
    OpenAICompatibleClientOptions,
} from '@/types'

import OpenAI from 'openai';

export function buildSystemPrompt(target: SummarizeTarget, language: SummarizeRequest['language']) {
	const lang = language ?? 'zh-CN'
	if (target === 'generic') {
		return lang === 'zh-CN'
			? '你是一个专业的技术文档助手。请为用户提供的内容生成简洁、结构化的摘要。要求：1) 保留关键信息与结论；2) 不要编造不存在的细节；3) 控制在 8-12 句以内；4) 适当使用小标题。'
			: 'You are a technical documentation assistant. Produce a concise, structured summary of the provided content. Requirements: (1) keep key information and conclusions, (2) do not invent details, (3) keep it within 8-12 sentences, (4) use short headings when appropriate.'
	}
	return lang === 'zh-CN' ? '请生成简洁摘要。' : 'Produce a concise summary.'
}

export function createOpenAICompatibleClient(options: OpenAICompatibleClientOptions): AiClient {
	return {
		async summarize(request: SummarizeRequest): Promise<SummarizeResult> {
			const system = buildSystemPrompt(request.target, request.language)

            const client = new OpenAI({
                apiKey: options.apiKey,
                baseURL: options.baseUrl,
                defaultHeaders: {
                    'User-Agent': 'claude-code',
                },
            });

            const res = await client.chat.completions.create({
                model: options.model,
                messages: [
                    { role: 'system', content: system },
                    { role: 'user', content: request.content },
                ],
                temperature: 0.7,
                max_tokens: 1024,
            });

			if (!res.choices || res.choices.length === 0) {
				throw new Error(
					'OpenAI compatible API request failed'
				)
			}

			const summary = res.choices?.[0]?.message?.content?.trim() ?? ''
			if (!summary) {
				throw new Error('AI summarize succeeded but returned empty content.')
			}
			return { summary, raw: res }
		}
	}
}

const SUMMARY_START = '<!-- AI_SUMMARY_START -->'
const SUMMARY_END = '<!-- AI_SUMMARY_END -->'
export function upsertSummaryBlock(markdown: string, summary: string) {
	const normalized = ensureLf(markdown)
	const trimmedSummary = summary.trim()
	const block = `${SUMMARY_START}\n> **摘要**：${formatBlockquote(trimmedSummary)}\n${SUMMARY_END}\n\n`

	return ensureLf(`${block}${normalized.replace(/^\n+/, '')}`)
}

export function formatBlockquote(text: string) {
	const lines = ensureLf(text)
		.split('\n')
		.map((line) => line.trimEnd())
	if (lines.length <= 1) return lines[0] ?? ''
	return `\n> ${lines.join('\n> ')}`
}

export function ensureLf(text: string) {
	return text.replace(/\r\n/g, '\n')
}
