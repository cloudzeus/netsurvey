import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Καθολικός κανόνας: ΚΕΦΑΛΑΙΑ, 11px (κάτω από xs), ελαφρύ tracking, και μια
// κουκίδα με πιο έντονο χρώμα στην αρχή (κρύβεται αν το badge έχει δικό του icon).
const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-sm border px-1.5 py-0.5 text-[length:var(--fs-11)] leading-4 font-semibold uppercase tracking-wide w-fit whitespace-nowrap shrink-0 gap-1 overflow-hidden transition-colors [&>svg]:size-3 [&>svg]:pointer-events-none before:content-[''] before:size-1.5 before:rounded-full before:shrink-0 [&:has(svg)]:before:hidden",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground before:bg-white/80 [a&]:hover:bg-primary/90",
        secondary: "border-transparent bg-secondary text-secondary-foreground before:bg-foreground/50 [a&]:hover:bg-secondary/90",
        destructive: "border-transparent bg-destructive text-white before:bg-white/80 [a&]:hover:bg-destructive/90",
        outline: "text-foreground before:bg-foreground/50 [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        // Καταστάσεις: απαλό φόντο, σκούρο κείμενο, λεπτό περίγραμμα, έντονη κουκίδα — ίδιες παντού.
        success: "border-green-200 bg-green-50 text-green-800 before:bg-green-500",
        warning: "border-amber-200 bg-amber-50 text-amber-800 before:bg-amber-500",
        danger: "border-red-200 bg-red-50 text-red-800 before:bg-red-500",
        info: "border-blue-200 bg-blue-50 text-blue-800 before:bg-blue-500",
        neutral: "border-gray-200 bg-gray-50 text-gray-700 before:bg-gray-400",
        accent: "border-violet-200 bg-violet-50 text-violet-800 before:bg-violet-500",
      },
    },
    defaultVariants: { variant: "default" },
  }
)

function Badge({
  className,
  variant,
  asChild = false,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "span"
  return <Comp data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge, badgeVariants }
