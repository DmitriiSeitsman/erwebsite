const basePath = process.env.SITE_BASE_PATH ?? '/erwebsite'
if (basePath && !/^\/[A-Za-z0-9._-]+$/.test(basePath)) throw Error('Invalid SITE_BASE_PATH')
export default { env: { NEXT_PUBLIC_BASE_PATH: basePath }, output: 'export', basePath, trailingSlash: true }
