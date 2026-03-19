import { execa } from 'execa'
import { consola } from 'consola'
import fs from 'fs-extra'
import { resolve } from 'path'
import { createRequire } from 'module'
import { pathToFileURL } from 'url'

// 注意：import() 只能写“包名/路径”，不能带版本号。
const AI_PLUGIN_PKG = '@knowledge-base/cli-ai'

export interface CliAiPluginModule {
  summarizeFromFile(options: { cwd: string; file: string; target: string }): Promise<void>
}

export async function loadAiPlugin(options: { cwd: string; autoInstall: boolean }): Promise<CliAiPluginModule> {
  try {
    const mod = (await importFromCwd(options.cwd, AI_PLUGIN_PKG)) as unknown as CliAiPluginModule
    assertPluginShape(mod)
    return mod
  } catch (err) {
    if (!isModuleNotFound(err)) {
      throw err
    }

    if (!options.autoInstall) {
      throw new Error(`未检测到 AI 插件：${AI_PLUGIN_PKG}。请安装后重试。`)
    }

    const shouldInstall = await consola.prompt(`未检测到 AI 插件 ${AI_PLUGIN_PKG}，是否现在安装？`, {
      type: 'confirm',
      initial: true
    })
    if (!shouldInstall) {
      throw new Error(`已取消安装。你可以手动执行：pnpm add -D ${AI_PLUGIN_PKG}`)
    }

    await installAiPlugin(options.cwd)

    const mod = (await importFromCwd(options.cwd, AI_PLUGIN_PKG)) as unknown as CliAiPluginModule
    assertPluginShape(mod)
    return mod
  }
}

function assertPluginShape(mod: CliAiPluginModule) {
  if (!mod || typeof mod.summarizeFromFile !== 'function') {
    throw new Error(`AI 插件 ${AI_PLUGIN_PKG} 加载成功，但导出不符合预期（缺少 summarizeFromFile）。`)
  }
}

function isModuleNotFound(err: unknown) {
  if (!err || typeof err !== 'object') return false
  const anyErr = err as any
  return (
    anyErr.code === 'ERR_MODULE_NOT_FOUND' ||
    (typeof anyErr.message === 'string' && anyErr.message.includes('Cannot find module'))
  )
}

async function installAiPlugin(cwd: string) {
  const pm = await detectPackageManager(cwd)
  const args =
    pm === 'pnpm'
      ? ['add', '-D', AI_PLUGIN_PKG]
      : pm === 'yarn'
        ? ['add', '-D', AI_PLUGIN_PKG]
        : ['install', '--save-dev', AI_PLUGIN_PKG]

  consola.info(`正在安装 AI 插件：${AI_PLUGIN_PKG}（${pm}）...`)
  await execa(pm, args, { cwd, stdio: 'inherit' })
  consola.success('AI 插件安装完成')
}

async function importFromCwd(cwd: string, spec: string) {
  // 从目标项目(cwd)解析依赖，避免从 CLI 包自身目录解析失败。
  const base = resolve(cwd)
  const require = createRequire(resolve(base, 'package.json'))
  const entry = require.resolve(spec)
  return await import(pathToFileURL(entry).href)
}

async function detectPackageManager(cwd: string): Promise<'pnpm' | 'yarn' | 'npm'> {
  const base = resolve(cwd)
  if (await fs.pathExists(resolve(base, 'pnpm-lock.yaml'))) return 'pnpm'
  if (await fs.pathExists(resolve(base, 'yarn.lock'))) return 'yarn'
  if (await fs.pathExists(resolve(base, 'package-lock.json'))) return 'npm'
  return 'pnpm'
}
