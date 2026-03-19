import {runMain as _runMain , defineCommand ,type CommandDef} from 'citty'
import {revertDefault} from '../utils/index.js'

const commands = {
    init : () => import('../../src/commands/create.js').then(revertDefault<CommandDef>),
    ai : () => import('../../src/commands/ai.js').then(revertDefault<CommandDef>),
    help : () => import('../../src/commands/help.js').then(revertDefault<CommandDef>),
} as const

const main = defineCommand({
    subCommands: commands
})

export const runMain = () => _runMain(main)