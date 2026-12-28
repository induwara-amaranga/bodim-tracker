"use client";
// Forms that call Server Actions through useActionState.
// We dispatch from onSubmit (not <form action>) so React doesn't reset the fields
// when the server returns validation errors: what the user typed stays put.
import { createContext, startTransition, use, useActionState, useEffect, useRef, type MouseEvent, type ReactNode } from "react";
import type { FormState } from "@/lib/schemas";
import { cn } from "@/lib/format";
import { Button, Label, Notice } from "./ui";
import { Icon } from "./icons";

type Action = (state: FormState, fd: FormData) => Promise<FormState>;
const Ctx = createContext<{ state: FormState; pending: boolean }>({ state: {}, pending: false });

export function ActionForm({
  action, children, className, resetOnSuccess = false, onSuccess, hideMessage = false,
}: {
  action: Action; children: ReactNode; className?: string; resetOnSuccess?: boolean; onSuccess?: () => void; hideMessage?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  const handled = useRef<FormState | null>(null);

  useEffect(() => {
    if (state.ok && handled.current !== state) {
      handled.current = state;
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
  }, [state, resetOnSuccess, onSuccess]);

  return (
    <Ctx value={{ state, pending }}>
      <form
        ref={ref}
        noValidate
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
          if (submitter?.name) fd.set(submitter.name, submitter.value);
          startTransition(() => dispatch(fd));
        }}
      >
        {children}
        {!hideMessage && <FormMessage />}
      </form>
    </Ctx>
  );
}

export function FormMessage({ className }: { className?: string }) {
  const { state } = use(Ctx);
  if (!state.message) return null;
  return (
    <Notice tone={state.ok ? "green" : "red"} className={cn("mt-4", className)}>
      <span role="status">{state.message}</span>
    </Notice>
  );
}

export function useFieldError(name: string) {
  return use(Ctx).state.errors?.[name]?.[0];
}

export function FieldError({ name }: { name: string }) {
  const err = useFieldError(name);
  return err ? <p className="mt-1 text-xs text-red-600">{err}</p> : null;
}

/** Label + control + hint + error for one named field. */
export function Field({ name, label, hint, optional, children, className }: { name: string; label: ReactNode; hint?: ReactNode; optional?: boolean; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={name} className="block">
        <Label hint={optional ? "(optional)" : undefined}>{label}</Label>
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      <FieldError name={name} />
    </div>
  );
}

export function SubmitButton({ children, name, value, variant = "primary", size, className, icon, onClick }: {
  children: ReactNode; name?: string; value?: string; variant?: "primary" | "secondary" | "danger" | "ghost" | "whatsapp"; size?: "sm" | "md" | "lg"; className?: string; icon?: Parameters<typeof Icon>[0]["name"];
  /** Call preventDefault() to stop the form being sent. */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
}) {
  const { pending } = use(Ctx);
  return (
    <Button type="submit" name={name} value={value} variant={variant} size={size} disabled={pending} className={className} onClick={onClick}>
      {pending ? <Spinner /> : icon && <Icon name={icon} className="size-4" />}
      {children}
    </Button>
  );
}

export function Spinner({ className = "size-4" }: { className?: string }) {
  return <span className={cn("inline-block animate-spin rounded-full border-2 border-current border-r-transparent", className)} aria-hidden />;
}
