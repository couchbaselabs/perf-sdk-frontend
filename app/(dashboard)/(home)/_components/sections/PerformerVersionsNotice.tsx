import { RefreshCw } from "lucide-react"
import { Button } from "@/src/components/ui/button"
import type { PerformerVersions } from "@/src/shared/hooks/use-performer-versions"

interface PerformerVersionsNoticeProps {
  status: PerformerVersions["status"]
  sdkName: string
  onRetry: () => void
}

// Takes the place of the charts while there is no performer version to query them with.
export function PerformerVersionsNotice({ status, sdkName, onRetry }: PerformerVersionsNoticeProps) {
  return (
    <div className="bg-white rounded-lg border shadow-sm p-6 mb-8 text-center text-muted-foreground">
      {status === "pending" && (
        <p className="flex items-center justify-center gap-2">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading performer versions
        </p>
      )}
      {status === "error" && (
        <>
          <p>Could not load the performer versions for {sdkName}.</p>
          <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Retry
          </Button>
        </>
      )}
      {status === "success" && <p>There are no performance runs with a performer version for {sdkName}.</p>}
    </div>
  )
}
