export const ColorDot = ({ hex }: { hex: string }) => (
  <span
    aria-hidden
    className="border-ui-border-strong inline-block size-4 shrink-0 rounded-full border"
    style={{ backgroundColor: `#${hex}` }}
  />
)
