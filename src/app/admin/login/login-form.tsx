"use client";

import { useActionState } from "react";
import { Result, useKeepFieldsSubmit } from "@/components/admin/action-form";
import { sendMagicLink } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(sendMagicLink, null);
  const onSubmit = useKeepFieldsSubmit(action);
  return (
    <form action={action} onSubmit={onSubmit} className="aform">
      <label className="afield">
        <span>Email</span>
        <input type="email" name="email" required autoComplete="email" inputMode="email" />
      </label>
      <div className="aform-foot">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Sending…" : "Email me a sign-in link"}
        </button>
      </div>
      <Result state={state} />
    </form>
  );
}
