import type { ReactNode } from "react"

type MessagePageProps = {
  title: string
  text: string
  children: ReactNode
}

export function MessagePage({ title, text, children }: MessagePageProps) {
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-[760px] flex-col items-start justify-center gap-5 px-4 py-16 md:px-6">
      <h1 className="font-display text-display-l">{title}</h1>
      <p className="text-base leading-6 md:text-[17px] md:leading-[27px]">
        {text}
      </p>
      {children}
    </section>
  )
}
