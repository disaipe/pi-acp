import { readFileSync, writeFileSync } from 'node:fs'
import { defineConfig, type Options } from 'tsup'

import upstream from '../tsup.config'

// Сборка для nakama: та же, что у upstream, но SDK ACP внутри файла, без node_modules.
// Остаются только встроенные модули Node; запуск: `node pi-acp/index.js`.
const base = upstream as Options
const outDir = '.dist/nakama/pi-acp'

export default defineConfig({
  ...base,
  outDir,
  noExternal: [/^@agentclientprotocol\//],
  sourcemap: false,
  // Свой package.json рядом с файлами: адаптер берёт из него версию (ищет вверх по папкам,
  // без него нашёл бы чужой), а `type: module` убирает угадывание формата модулей в Node.
  async onSuccess() {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
    const own = { name: pkg.name, version: pkg.version, private: true, type: 'module', license: pkg.license }
    writeFileSync(`${outDir}/package.json`, JSON.stringify(own, null, 2) + '\n')
  }
})
