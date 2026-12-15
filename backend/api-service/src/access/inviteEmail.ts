import type { Bindings } from '../env'
import { sendEmail } from '../platform/email'

// The email an invite is sent as. Edit the wording or style it per app;
// keep the link: the invite page it opens hands the token to the app.
export function inviteEmail(invite: { role: string; link: string; expiresAt: Date; appName?: string }) {
  const app = invite.appName?.trim() || 'the app'
  const until = invite.expiresAt.toUTCString()
  const html = (value: string) =>
    value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)
  return {
    subject: `You're invited to join ${app} as ${invite.role}`,
    text: `You've been invited to join ${app} as ${invite.role}.\n\nOpen this link on your phone, then sign in to accept:\n${invite.link}\n\nThe invite works once and expires ${until}. If you weren't expecting it, ignore this email.`,
    html: `<p>You've been invited to join ${html(app)} as <strong>${html(invite.role)}</strong>.</p>
<p><a href="${html(invite.link)}" style="display:inline-block;padding:12px 20px;background:#111;color:#fff;border-radius:8px;text-decoration:none">Accept invite</a></p>
<p>Open it on your phone, then sign in to accept. The invite works once and expires ${html(until)}.</p>
<p style="color:#666">If you weren't expecting it, ignore this email.</p>`,
  }
}

const BARE_SCHEME = /^[a-z][a-z0-9.+-]*$/i

/** `https://<site host>/__newly/invite?token=...&app=<scheme>`: a Newly page that opens the app with
 *  the token, or shows it to paste. NEWLY_APP_SCHEME may list several schemes; the first one is used. */
export function inviteLink(env: Pick<Bindings, 'NEWLY_SITE_HOST' | 'NEWLY_APP_SCHEME'>, token: string): string {
  const params = new URLSearchParams({ token })
  const scheme = (env.NEWLY_APP_SCHEME ?? '')
    .split(',')
    .map((s) => s.trim())
    .find((s) => BARE_SCHEME.test(s) && !/^https?$/i.test(s))
  if (scheme) params.set('app', scheme)
  return `https://${env.NEWLY_SITE_HOST}/__newly/invite?${params}`
}

export async function sendInviteEmail(env: Bindings, to: string, invite: { token: string; role: string; expiresAt: Date }) {
  await sendEmail(env, { to, ...inviteEmail({ role: invite.role, link: inviteLink(env, invite.token), expiresAt: invite.expiresAt, appName: env.NEWLY_APP_NAME }) })
}
