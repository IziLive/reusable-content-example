export const isLegacyAdminHref = (href: string): boolean => {
  try {
    const pathname = new URL(href, 'https://payload.invalid').pathname
    return pathname === '/admin' || pathname.startsWith('/admin/')
  } catch {
    return false
  }
}
