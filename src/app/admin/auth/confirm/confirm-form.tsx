"use client";

import { useActionState } from "react";
import { Result, useKeepFieldsSubmit } from "@/components/admin/action-form";
import { confirmEmailLink } from "../../actions";

export function ConfirmForm({ tokenHash, type }: { tokenHash: string; type: string }) {
  const [state, action, pending] = useActionState(confirmEmailLink, null);
  const onSubmit = useKeepFieldsSubmit(action);
  return (
    <form action={action} onSubmit={onSubmit} className="aform">
      <p className="muted">Press the button to finish signing in on this device.</p>
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <div className="aform-foot">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </div>
      <Result state={state} />
      {state && !state.ok && (
        <p>
          <a href="/admin/login">Back to sign in</a>
        </p>
      )}
    </form>
  );
}
