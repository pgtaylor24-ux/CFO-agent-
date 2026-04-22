import * as React from 'react'
import { cn, getStatusColor, getStatusLabel } from '@/lib/utils'

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status?: string
  variant?: 'default' | 'outline'
}

export function Badge({ status, variant = 'default', className, children, ...props }: BadgeProps) {
  const colorClass = status ? getStatusColor(status) : 'bg-gray-100 text-gray-700'
  const label = children ?? (status ? getStatusLabel(status) : '')

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
        variant === 'outline' ? 'border bg-transparent' : colorClass,
        className
      )}
      {...props}
    >
      {label}
    </span>
  )
}
