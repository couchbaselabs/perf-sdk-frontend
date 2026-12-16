import { ChevronDown } from "lucide-react"
import { Button } from "@/src/components/ui/button"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/src/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/src/components/ui/tooltip"

interface PerformerVersionSelectProps {
  available: readonly number[]
  selected: readonly number[]
  onToggle: (version: number) => void
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PerformerVersionSelect({ available, selected, onToggle, open, onOpenChange }: PerformerVersionSelectProps) {
  const label = selected.join(", ")

  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <span className="whitespace-nowrap">Performer version</span>
      <DropdownMenu open={open} onOpenChange={onOpenChange}>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" aria-label={`Performer version ${label}`}>
            {label}
            <ChevronDown className="ml-1 h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {available.map((version) => {
            const checked = selected.includes(version)
            return (
              <DropdownMenuCheckboxItem
                key={version}
                checked={checked}
                disabled={checked && selected.length === 1}
                onCheckedChange={() => onToggle(version)}
                // Keeps the menu open so several versions can be ticked.
                onSelect={(event) => event.preventDefault()}
              >
                {version}
              </DropdownMenuCheckboxItem>
            )
          })}
        </DropdownMenuContent>
      </DropdownMenu>
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="w-4 h-4 rounded-full bg-muted flex items-center justify-center cursor-help">?</div>
          </TooltipTrigger>
          <TooltipContent>
            <p>The performer is the test program that drives the SDK.</p>
            <p>Its version goes up when it changes in a way that affects results.</p>
            <p>Results of different performer versions are not comparable.</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  )
}
