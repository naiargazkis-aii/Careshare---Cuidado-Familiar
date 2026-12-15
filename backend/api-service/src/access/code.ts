import { base64url } from 'jose'

const encoder = new TextEncoder()

/** True when `signature` is b64url(HMAC-SHA256(key as UTF-8, rawBody)): how the Newly platform
 *  signs its requests to this backend with NEWLY_ACCESS_KEY. subtle.verify compares in constant time. */
export async function verifyPlatformSignature(key: string, rawBody: string, signature: string): Promise<boolean> {
  let mac: Uint8Array
  try {
    mac = base64url.decode(signature)
  } catch {
    return false
  }
  const hmac = await crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  return crypto.subtle.verify('HMAC', hmac, mac, encoder.encode(rawBody))
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
