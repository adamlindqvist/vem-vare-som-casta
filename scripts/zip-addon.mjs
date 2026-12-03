// Zips addons/casta-fishing into public/casta-fishing.zip so the site can offer it as a download.
// The zip holds the casta-fishing folder itself, so it can be extracted straight into Interface\AddOns.
// Uses only Node's zlib (crc32 needs Node 22.2+).
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { crc32, deflateRawSync } from 'node:zlib'

const root = join(import.meta.dirname, '..')
const src = join(root, 'addons', 'casta-fishing')
const out = join(root, 'public', 'casta-fishing.zip')

function files(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.startsWith('.') ? [] : [join(dir, e.name)]))
}

/** MS-DOS date and time, as zip stores them. */
function dosTime(d) {
  return {
    time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    date: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  }
}

const locals = []
const centrals = []
let offset = 0

for (const file of files(src)) {
  const name = Buffer.from(`casta-fishing/${relative(src, file).split('\\').join('/')}`)
  const data = readFileSync(file)
  const packed = deflateRawSync(data, { level: 9 })
  const crc = crc32(data)
  const { time, date } = dosTime(statSync(file).mtime)

  const local = Buffer.alloc(30)
  local.writeUInt32LE(0x04034b50, 0)
  local.writeUInt16LE(20, 4) // version needed
  local.writeUInt16LE(0x0800, 6) // UTF-8 names
  local.writeUInt16LE(8, 8) // deflate
  local.writeUInt16LE(time, 10)
  local.writeUInt16LE(date, 12)
  local.writeUInt32LE(crc, 14)
  local.writeUInt32LE(packed.length, 18)
  local.writeUInt32LE(data.length, 22)
  local.writeUInt16LE(name.length, 26)

  const central = Buffer.alloc(46)
  central.writeUInt32LE(0x02014b50, 0)
  central.writeUInt16LE(20, 4) // version made by
  central.writeUInt16LE(20, 6)
  central.writeUInt16LE(0x0800, 8)
  central.writeUInt16LE(8, 10)
  central.writeUInt16LE(time, 12)
  central.writeUInt16LE(date, 14)
  central.writeUInt32LE(crc, 16)
  central.writeUInt32LE(packed.length, 20)
  central.writeUInt32LE(data.length, 24)
  central.writeUInt16LE(name.length, 28)
  central.writeUInt32LE(offset, 42)

  locals.push(local, name, packed)
  centrals.push(central, name)
  offset += local.length + name.length + packed.length
}

const dir = Buffer.concat(centrals)
const end = Buffer.alloc(22)
end.writeUInt32LE(0x06054b50, 0)
end.writeUInt16LE(centrals.length / 2, 8)
end.writeUInt16LE(centrals.length / 2, 10)
end.writeUInt32LE(dir.length, 12)
end.writeUInt32LE(offset, 16)

mkdirSync(join(root, 'public'), { recursive: true })
writeFileSync(out, Buffer.concat([...locals, dir, end]))
console.log(`[zip-addon] wrote public/casta-fishing.zip (${centrals.length / 2} files)`)
