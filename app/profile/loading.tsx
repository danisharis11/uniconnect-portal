import { Skeleton } from "@/components/ui/skeleton"

export default function ProfileLoading() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48 max-w-full" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <Skeleton className="h-80 rounded-lg" />
      <Skeleton className="h-44 rounded-lg" />
    </div>
  )
}
