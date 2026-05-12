import { defineCommand } from 'citty'
import summarize from './ai-summarize.js'
import index from './ai-index.js'

export default defineCommand({
  meta: {
    name: 'ai',
    description: 'AI 能力（通过可选插件提供）'
  },
  subCommands: {
    summarize,
    index
  }
})

