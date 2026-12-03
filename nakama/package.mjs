import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Архив сборки для nakama и описание версии рядом с ним.
// Аргументы: имя версии (тег релиза), коммит upstream, коммит ветки nakama, версия pi, на которой проверено.
const [tag, upstreamCommit, nakamaCommit, piVersion] = process.argv.slice(2)
if (!tag || !upstreamCommit || !nakamaCommit || !piVersion)
  throw new Error('usage: package.mjs <tag> <upstream> <nakama> <pi>')

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const archive = `pi-acp-${tag}.tar.gz`
const dist = join('.dist', 'nakama-release')
execFileSync('mkdir', ['-p', dist])
// Одинаковые байты при одинаковом содержимом: фиксированные время, владелец и порядок.
execFileSync('tar', [
  '--sort=name',
  '--mtime=@0',
  '--owner=0',
  '--group=0',
  '--numeric-owner',
  '-cf',
  join(dist, archive.replace(/\.gz$/, '')),
  '-C',
  '.dist/nakama',
  'pi-acp'
])
execFileSync('gzip', ['-n', '-9', '-f', join(dist, archive.replace(/\.gz$/, ''))])
const sha256 = createHash('sha256')
  .update(readFileSync(join(dist, archive)))
  .digest('hex')
writeFileSync(join(dist, `${archive}.sha256`), `${sha256}  ${archive}\n`)

const manifest = {
  name: 'pi-acp',
  version: pkg.version,
  tag,
  upstream: { repository: 'regadas/pi-acp', commit: upstreamCommit },
  commit: nakamaCommit,
  archive,
  sha256,
  entry: 'pi-acp/index.js',
  node: pkg.engines?.node ?? null,
  testedWithPi: piVersion
}
writeFileSync(join(dist, 'pi-acp.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify(manifest, null, 2))
