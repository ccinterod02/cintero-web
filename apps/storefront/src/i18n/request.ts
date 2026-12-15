import { getRequestConfig } from "next-intl/server"

export const defaultLocale = "es"

export default getRequestConfig(async () => ({
  locale: defaultLocale,
  messages: (await import(`../../messages/${defaultLocale}.json`)).default,
}))
