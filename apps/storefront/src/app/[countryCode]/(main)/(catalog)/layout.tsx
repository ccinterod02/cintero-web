import { CatalogShellContainer } from "@modules/store/containers/catalog-shell-container"

export default async function CatalogLayout(props: {
  children: React.ReactNode
  params: Promise<{ countryCode: string }>
}) {
  const { countryCode } = await props.params

  return (
    <CatalogShellContainer countryCode={countryCode}>
      {props.children}
    </CatalogShellContainer>
  )
}
