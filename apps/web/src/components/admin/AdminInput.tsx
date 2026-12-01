import { forwardRef } from 'react';
import { cn } from '@/lib/cn';

// Matches the dashboard side's components/ui/Input.tsx role, but for the
// admin panel's pinned-dark surface-3/line-2 tier (form-control fill, one
// step lighter than card background) — repeated as a raw className string
// on every admin text input/select before this.
const fieldClass = 'bg-surface-3 border border-line-2 rounded-xl px-3 py-2 text-sm text-ink placeholder-ink-muted focus:outline-none focus:border-brand-blue/60 disabled:opacity-40';

export const AdminInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn(fieldClass, className)} {...props} />
  )
);
AdminInput.displayName = 'AdminInput';

export const AdminSelect = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select ref={ref} className={cn(fieldClass, className)} {...props}>
      {children}
    </select>
  )
);
AdminSelect.displayName = 'AdminSelect';

export const AdminTextarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn(fieldClass, className)} {...props} />
  )
);
AdminTextarea.displayName = 'AdminTextarea';
