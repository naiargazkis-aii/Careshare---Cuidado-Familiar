import { describe, expect, it } from 'vitest'
import { sha256Hex, verifyPlatformSignature } from '../../../src/access/code'

/**
 * The platform signs its requests in control-plane/packages/shared/src/newlyBackendAccess.ts, so the
 * format is a contract: x-newly-signature = b64url(HMAC-SHA256(key = NEWLY_ACCESS_KEY as UTF-8, raw body)).
 */

// The contract's fixed vector, asserted on both sides so the signer and this verifier can't drift.
const VECTOR = {
  key: 'ab'.repeat(32),
  body: '{"email":"owner@example.com","role":"admin","nonce":"AQEBAQEBAQEBAQEBAQEBAQ","exp":1800000300}',
  signature: '4LdQ_TP6QjDycGQQ6Tl58LiBf1UlyKqX7HtT6tC-wys',
}

describe('verifyPlatformSignature', () => {
  it('accepts the fixed vector', async () => {
    expect(await verifyPlatformSignature(VECTOR.key, VECTOR.body, VECTOR.signature)).toBe(true)
  })

  it('rejects a body changed after signing, even by whitespace', async () => {
    expect(await verifyPlatformSignature(VECTOR.key, VECTOR.body.replace('admin', 'staff'), VECTOR.signature)).toBe(false)
    expect(await verifyPlatformSignature(VECTOR.key, VECTOR.body.replace(',', ', '), VECTOR.signature)).toBe(false)
  })

  it('rejects a signature made with another key', async () => {
    expect(await verifyPlatformSignature('cd'.repeat(32), VECTOR.body, VECTOR.signature)).toBe(false)
  })

  it.each(['', 'AAAA', '!!!', VECTOR.signature.slice(0, -2)])('rejects malformed signature %j without throwing', async (signature) => {
    expect(await verifyPlatformSignature(VECTOR.key, VECTOR.body, signature)).toBe(false)
  })
})

describe('sha256Hex', () => {
  it('matches the standard digest', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})
