import type { Event } from "@sentry/browser"

const GOOGLE_CRAWLER = /Googlebot|GoogleOther|Google-InspectionTool/
const ABORTED_TRANSITION =
  /^(InvalidStateError: )?Transition was aborted because of invalid state\. Prepaint layout check failed$/

export const isCrawlerNoise = ({ exception, request }: Event) =>
  GOOGLE_CRAWLER.test(request?.headers?.["User-Agent"] ?? "") &&
  !!exception?.values?.some(({ value }) => ABORTED_TRANSITION.test(value ?? ""))
