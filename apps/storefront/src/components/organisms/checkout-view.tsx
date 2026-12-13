import {
  CheckoutForm,
  type CheckoutFormProps,
} from "@components/organisms/checkout-form"
import {
  OrderSummaryAside,
  OrderSummaryDetails,
  type OrderSummaryProps,
} from "@components/organisms/order-summary"

export type CheckoutViewProps = {
  titleStart: string
  titleAccent?: string
  summary: OrderSummaryProps
  form: CheckoutFormProps
}

export function CheckoutView({
  titleStart,
  titleAccent,
  summary,
  form,
}: CheckoutViewProps) {
  return (
    <div className="mx-auto grid max-w-[1200px] gap-y-6 px-4 pb-16 pt-6 md:grid-cols-[minmax(0,620px)_minmax(0,400px)] md:justify-between md:gap-x-16 md:gap-y-8 md:px-6 md:pb-20 md:pt-14">
      <h1 className="font-display text-[36px] font-semibold leading-10 md:col-start-1 md:text-[56px] md:leading-[60px]">
        {titleStart}
        {titleAccent && <em className="text-cobalt">{titleAccent}</em>}
      </h1>
      <OrderSummaryDetails {...summary} />
      <div className="md:col-start-1 md:row-start-2">
        <CheckoutForm {...form} />
      </div>
      <div className="hidden md:col-start-2 md:row-span-2 md:row-start-1 md:block">
        <OrderSummaryAside {...summary} />
      </div>
    </div>
  )
}
