export type AndroidCommentsCaptchaMode = 'off' | 'adaptive' | 'required'

export type AndroidCommentsCaptchaSettings = {
  mode: AndroidCommentsCaptchaMode
  provider: 'altcha'
}

export function getAndroidCommentsCaptchaSettings(): AndroidCommentsCaptchaSettings | null {
  const mode = (process.env.COMMENTS_ANDROID_CAPTCHA_MODE ?? 'adaptive')
    .trim()
    .toLowerCase()

  const provider = (process.env.COMMENTS_ANDROID_CAPTCHA_PROVIDER ?? 'altcha')
    .trim()
    .toLowerCase()

  if (mode !== 'off' && mode !== 'adaptive' && mode !== 'required') return null
  if (provider !== 'altcha') return null

  return {
    mode,
    provider: 'altcha',
  }
}