export type CommentsCaptchaMode = 'turnstile' | 'altcha' | 'off'

/**
 * Keep compatibility with the temporary Turnstile diagnostic switch.
 * An explicit provider setting always takes precedence.
 */
export const getCommentsCaptchaMode = (): CommentsCaptchaMode | null => {
  const configured = process.env.COMMENTS_CAPTCHA_PROVIDER

  if (configured !== undefined) {
    const normalized = configured.trim().toLowerCase()
    if (normalized === 'turnstile' || normalized === 'altcha' || normalized === 'off') {
      return normalized
    }
    return null
  }

  return process.env.COMMENTS_TURNSTILE_ENABLED === 'false' ? 'off' : 'turnstile'
}
