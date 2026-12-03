import assert from 'node:assert/strict'
import { cp, readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { withSmokeAgent } from '../scripts/smoke-client.mjs'
import { withIsolation, isolatedEnv, SMOKE_CREDENTIAL_PLACEHOLDER } from '../scripts/isolated-env.mjs'

// Проверка сборки для nakama без ключей и сети к провайдеру: сборка запускается из
// папки вне репозитория (без node_modules) и отвечает тем, на что опирается nakama:
// возможности initialize, session/new с настройками сессии, list, close, delete.

const out = process.argv[2] ?? '.dist/nakama/pi-acp'
const files = (await readdir(out)).sort()
assert.deepEqual(
  files,
  ['acp-extension.js', 'index.js', 'package.json'],
  `в сборке лишние или нет нужных файлов: ${files}`
)
const { version } = JSON.parse(await readFile(join(out, 'package.json'), 'utf8'))

await withIsolation('pi-acp-nakama-', async dirs => {
  // Копия вне репозитория: импорт пакета из node_modules здесь не найдётся.
  const bin = join(dirs.root, 'pi-acp')
  await cp(out, bin, { recursive: true })
  await withSmokeAgent(
    async client => {
      const init = await client.request('initialize', { protocolVersion: 1, clientCapabilities: {} })
      assert.equal(init.protocolVersion, 1)
      assert.equal(init.agentInfo?.version, version, 'версия адаптера из своего package.json')
      const caps = init.agentCapabilities
      assert.equal(caps.loadSession, true, 'loadSession')
      assert.equal(caps.promptCapabilities?.image, true, 'promptCapabilities.image')
      for (const cap of ['list', 'resume', 'close', 'delete'])
        assert.ok(caps.sessionCapabilities?.[cap], `sessionCapabilities.${cap}`)

      const session = await client.request('session/new', { cwd: dirs.workspace, mcpServers: [] })
      assert.ok(session.sessionId, 'session/new: sessionId')
      const options = (session.configOptions ?? []).map(o => o.id)
      assert.ok(options.includes('model'), `configOptions без model: ${options}`)

      // Сессия pi появляется на диске с первым сообщением: пустая в списке может не быть.
      const list = await client.request('session/list', { cwd: dirs.workspace })
      assert.ok(Array.isArray(list.sessions), 'session/list: sessions')

      await client.request('session/close', { sessionId: session.sessionId })
      await client.request('session/delete', { sessionId: session.sessionId })
      console.log(`nakama check: ${init.agentInfo?.name} ${init.agentInfo?.version}, configOptions: ${options}`)
    },
    {
      args: [join(bin, 'index.js')],
      env: {
        ...isolatedEnv(process.env, dirs),
        // Только чтобы pi перечислил модели; к провайдеру запросов нет.
        ANTHROPIC_API_KEY: SMOKE_CREDENTIAL_PLACEHOLDER,
        OPENAI_API_KEY: SMOKE_CREDENTIAL_PLACEHOLDER,
        NODE_PATH: ''
      }
    }
  )
})
console.log('nakama check passed')
