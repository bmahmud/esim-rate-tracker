"use client";

import { useActionState, useTransition, type FormEvent, type ReactNode } from "react";
import type { ActionResult } from "@/lib/admin/store";

type Action = (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;

/**
 * Submit through a transition instead of the form's native action, so React doesn't clear the
 * fields afterwards (a form with a validation error keeps what was typed). Without JavaScript the
 * form still posts to the Server Action.
 */
export function useKeepFieldsSubmit(dispatch: (fd: FormData) => void, confirm?: string) {
  const [, startTransition] = useTransition();
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (confirm && !window.confirm(confirm)) return;
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    startTransition(() => dispatch(fd));
  };
}

/** A form posting to a Server Action, with its result announced next to the button. */
export function ActionForm({
  action,
  children,
  submit,
  className,
  buttonClass = "btn",
  confirm,
  inline = false,
}: {
  action: Action;
  children?: ReactNode;
  submit: string;
  className?: string;
  buttonClass?: string;
  /** Ask before submitting (for removals). */
  confirm?: string;
  inline?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const onSubmit = useKeepFieldsSubmit(formAction, confirm);
  return (
    <form action={formAction} onSubmit={onSubmit} className={`${inline ? "aform-inline" : "aform"} ${className ?? ""}`}>
      {children}
      <div className="aform-foot">
        <button type="submit" className={buttonClass} disabled={pending}>
          {pending ? "Working…" : submit}
        </button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function Result({ state }: { state: ActionResult | null }) {
  return (
    <div role="status" aria-live="polite" className="aresult">
      {state && (
        <>
          <p className={state.ok ? "ok" : "err"}>{state.message}</p>
          {state.details?.length ? (
            <ul className={state.ok ? "" : "err"}>
              {state.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  );
}
