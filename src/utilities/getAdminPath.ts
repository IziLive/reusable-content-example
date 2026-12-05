export const getAdminPath = (): string => {
  const configuredAdminPath = process.env.PAYLOAD_ADMIN_PATH?.trim()

  return configuredAdminPath
    ? \`/\${configuredAdminPath.replace(/^\/+|\/+$/g, '')}\`
    : '/admin'
}
