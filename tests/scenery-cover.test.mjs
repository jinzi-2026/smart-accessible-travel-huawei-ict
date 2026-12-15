import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { sceneryCover } from '../src/app/sceneryCover.ts'

const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8')

test('cover and fallback resolve to valid bundled windmill assets', async () => {
  for (const [name, marker] of [[sceneryCover.webp, 'RIFF'], [sceneryCover.jpeg, '\xff\xd8']]) {
    const data = await readFile(new URL('../public' + name, import.meta.url))
    assert.ok(data.length < 400_000)
    assert.equal(data.subarray(0, marker.length).toString('latin1'), marker)
  }
})

test('the cover is decorative and static, with a JPEG fallback', async () => {
  const cover = await read('src/components/HomeCover.tsx')
  assert.match(cover, /aria-hidden="true"/)
  assert.match(cover, /srcSet=\{sceneryCover.webp\}/)
  assert.match(cover, /src=\{sceneryCover.jpeg\} alt=""/)
  assert.doesNotMatch(cover, /canvas|requestAnimationFrame/)
})

test('offline packaging includes both windmill formats with their MIME types', async () => {
  const bundle = await read('scripts/build-offline.mjs')
  assert.match(bundle, /'hero-windmill.webp': 'image\/webp', 'hero-windmill.jpg': 'image\/jpeg'/)
  assert.match(bundle, /Object.keys\(coverAssets\).map/)
  assert.doesNotMatch(bundle, /seu-emblem|seu-sipailou/)
})
