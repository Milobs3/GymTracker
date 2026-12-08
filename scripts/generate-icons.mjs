import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const SIZES = [
  [192, 'icon-192.png'],
  [512, 'icon-512.png'],
  [180, 'apple-touch-icon.png'],
]

const BACKGROUND = [9, 9, 11]
const ACCENT = [190, 242, 100]
const SUPERSAMPLE = 4

// Formas del icono en un lienzo de 512 x 512.
const SHAPES = [
  { x: 88, y: 216, w: 56, h: 80, r: 16 },
  { x: 144, y: 188, w: 48, h: 136, r: 16 },
  { x: 192, y: 244, w: 128, h: 24, r: 12 },
  { x: 320, y: 188, w: 48, h: 136, r: 16 },
  { x: 368, y: 216, w: 56, h: 80, r: 16 },
]

function insideRoundedRect(px, py, shape) {
  const innerX = Math.max(shape.x + shape.r, Math.min(px, shape.x + shape.w - shape.r))
  const innerY = Math.max(shape.y + shape.r, Math.min(py, shape.y + shape.h - shape.r))
  const dx = px - innerX
  const dy = py - innerY
  return dx * dx + dy * dy <= shape.r * shape.r
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const typeBuffer = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])))
  return Buffer.concat([length, typeBuffer, data, crc])
}

function encodePng(width, height, rgba) {
  const stride = width * 4
  const raw = Buffer.alloc((stride + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bits por canal
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4)
  const scale = 512 / size
  const samples = SUPERSAMPLE * SUPERSAMPLE

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let hits = 0
      for (let sy = 0; sy < SUPERSAMPLE; sy++) {
        for (let sx = 0; sx < SUPERSAMPLE; sx++) {
          const px = (x + (sx + 0.5) / SUPERSAMPLE) * scale
          const py = (y + (sy + 0.5) / SUPERSAMPLE) * scale
          if (SHAPES.some((shape) => insideRoundedRect(px, py, shape))) {
            hits++
          }
        }
      }

      const coverage = hits / samples
      const offset = (y * size + x) * 4
      rgba[offset] = Math.round(
        BACKGROUND[0] + (ACCENT[0] - BACKGROUND[0]) * coverage,
      )
      rgba[offset + 1] = Math.round(
        BACKGROUND[1] + (ACCENT[1] - BACKGROUND[1]) * coverage,
      )
      rgba[offset + 2] = Math.round(
        BACKGROUND[2] + (ACCENT[2] - BACKGROUND[2]) * coverage,
      )
      rgba[offset + 3] = 255
    }
  }

  return encodePng(size, size, rgba)
}

for (const [size, file] of SIZES) {
  writeFileSync(`public/${file}`, renderIcon(size))
  console.log(`generated public/${file}`)
}
