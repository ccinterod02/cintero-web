type Step = { title: string; description: string }

type HowItWorksProps = {
  titleStart: string
  titleAccent: string
  steps: Step[]
}

export function HowItWorks({
  titleStart,
  titleAccent,
  steps,
}: HowItWorksProps) {
  return (
    <section id="como" className="bg-ink text-surface">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-9 px-4 py-14 md:px-6 md:py-20">
        <h2 className="font-display text-display-l">
          {titleStart}
          <em className="text-rose">{titleAccent}</em>
        </h2>
        <ol className="grid list-none grid-cols-1 gap-8 p-0 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="flex flex-col gap-2 border-t border-surface pt-5"
            >
              <span
                aria-hidden="true"
                className="font-display text-5xl italic leading-none text-rose"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <strong className="text-xl font-semibold">{step.title}</strong>
              <span className="text-base leading-normal">
                {step.description}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
