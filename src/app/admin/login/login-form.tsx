"use client";

import { useActionState, useState } from "react";
import { Result, useKeepFieldsSubmit } from "@/components/admin/action-form";
import { sendMagicLink, verifyEmailCode } from "../actions";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [sent, send, sending] = useActionState(sendMagicLink, null);
  const [checked, check, checking] = useActionState(verifyEmailCode, null);
  const onSend = useKeepFieldsSubmit(send);
  const onCheck = useKeepFieldsSubmit(check);
  return (
    <>
      <form action={send} onSubmit={onSend} className="aform">
        <label className="afield">
          <span>Email</span>
          <input
            type="email" name="email" required autoComplete="email" inputMode="email"
            value={email} onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <div className="aform-foot">
          <button type="submit" className="btn btn-primary" disabled={sending}>
            {sending ? "Sending…" : "Email me a sign-in code"}
          </button>
        </div>
        <Result state={sent} />
      </form>

      {sent?.ok && (
        <form action={check} onSubmit={onCheck} className="aform">
          <input type="hidden" name="email" value={email} />
          <label className="afield">
            <span>Code from the email</span>
            <input name="code" required autoComplete="one-time-code" inputMode="numeric" pattern="[0-9 ]{6,12}" maxLength={12} />
          </label>
          <div className="aform-foot">
            <button type="submit" className="btn btn-primary" disabled={checking}>
              {checking ? "Checking…" : "Sign in"}
            </button>
          </div>
          <Result state={checked} />
        </form>
      )}
    </>
  );
}
