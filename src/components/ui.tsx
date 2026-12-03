import type { ButtonHTMLAttributes, HTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Slot } from '@radix-ui/react-slot';
import { cn } from '../lib/utils';

export { cn };
const buttonVariants = cva('inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500', {
  variants: { variant: { default: 'bg-blue-600 text-white hover:bg-blue-700', secondary: 'bg-slate-100 text-slate-800 hover:bg-slate-200', outline: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50', destructive: 'bg-red-50 text-red-700 hover:bg-red-100' }, size: { default: 'h-10 px-4', sm: 'h-8 px-3', lg: 'h-12 px-6' } },
  defaultVariants: { variant: 'default', size: 'default' },
});
export function Button({ className, variant, size, asChild = false, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Component = asChild ? Slot : 'button';
  return <Component className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) { return <div className={cn('rounded-2xl border border-slate-200 bg-white shadow-sm', className)} {...props} />; }
export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) { return <input className={cn('h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100', className)} {...props} />; }
export function Select({ children, className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) { return <select className={cn('h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500', className)} {...props}>{children}</select>; }
export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'green' | 'red' | 'amber' }) {
  const styles = { slate: 'bg-slate-100 text-slate-600', green: 'bg-emerald-50 text-emerald-700', red: 'bg-rose-50 text-rose-700', amber: 'bg-amber-50 text-amber-700' };
  return <span className={cn('inline-flex rounded-full px-2.5 py-1 text-xs font-semibold', styles[tone])}>{children}</span>;
}
