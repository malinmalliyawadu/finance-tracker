import { redirect } from 'next/navigation'

/** Folded into Spending. Kept so old links and bookmarks still land. */
export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>
}) {
  const { period } = await searchParams
  redirect(period ? `/spending?period=${encodeURIComponent(period)}` : '/spending')
}
