import { cn } from "cn"

interface UniConnectMarkProps {
  className?: string
  variant?: "default" | "inverted"
  size?: "sm" | "md"
}

export function UniConnectMark({
  className,
  variant = "default",
  size = "md",
}: UniConnectMarkProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-md font-mono font-bold tracking-wider",
        size === "sm" ? "h-7 px-2 text-[11px]" : "h-8 px-2 text-xs",
        variant === "inverted"
          ? "bg-[#64B5F6] text-[#102A43]"
          : "bg-primary text-primary-foreground",
        className
      )}
    >
      UC
    </span>
  )
}
