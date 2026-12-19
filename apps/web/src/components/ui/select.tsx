'use client';

import React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  wrapperClassName?: string;
}

export function SelectField({
  className,
  wrapperClassName,
  children,
  ...props
}: SelectFieldProps) {
  return (
    <div className={cn('relative', wrapperClassName)}>
      <select
        className={cn(
          'w-full appearance-none rounded-lg border border-white/[0.08] bg-zinc-950 py-2 pl-3 pr-9 text-sm text-zinc-100 transition hover:border-white/[0.14] focus:border-white/[0.24] focus:outline-none',
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        size={16}
        strokeWidth={1.5}
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400"
      />
    </div>
  );
}
