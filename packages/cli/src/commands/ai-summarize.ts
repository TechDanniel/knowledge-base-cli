import { defineCommand } from 'citty'
import { resolve } from 'path'
import { consola } from 'consola'
import { loadAiPlugin } from '../utils/ai-plugin.js'

function pickStringArg(value: unknown, fallback: string = '.') {
  if (typeof value === 'string') return value
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
  return fallback
}

export default defineCommand({
  meta: {
    name: 'summarize',
    description: '为 Markdown 文档生成摘要'
  },
  args: {
    cwd: {
      type: 'string',
      description: '命令执行目录（用于解析 file 路径）',
      default: '.'
    },
    file: {
      type: 'string',
      description: '要生成摘要的 Markdown 文件路径（相对 cwd）'
    },
    target: {
      type: 'string',
      description: '摘要目标风格',
      default: 'generic'
    },
    install: {
      type: 'boolean',
      description: '未安装 AI 插件时是否自动安装',
      default: true
    }
  },
  async run({ args }) {
    const cwdInput = pickStringArg(args.cwd, '.')
    const cwd = resolve(cwdInput)

    const fileInput = pickStringArg(args.file)
    if (!fileInput) {
      consola.error('缺少必填参数：--file')
      return
    }

    const targetInput = pickStringArg(args.target, 'generic')

    const plugin = await loadAiPlugin({ cwd, autoInstall: Boolean(args.install) })
    if (!plugin || typeof plugin.summarizeFromFile !== 'function') {
      throw new Error('AI 插件未提供 summarizeFromFile，请升级 @knowledge-base/cli-ai。')
    }
    await plugin.summarizeFromFile({
      cwd,
      file: fileInput,
      target: targetInput
    })
  }
})
