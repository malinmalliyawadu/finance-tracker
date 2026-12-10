import { redirect } from 'next/navigation'

/** Folded into Spending. Kept so old links and bookmarks still land. */
export default async function LargePurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>
}) {
  const { period } = await searchParams
  redirect(`/spending?period=${period ? encodeURIComponent(period) : 'all'}#large`)
}
