"use client";

import { useSyncExternalStore } from "react";
import { CurrencyField, guessCurrency } from "./locale-fields";
import { Field, Input } from "./ui";

export function SignupFields() {
  // Known only in the browser; the key applies it once it is.
  const zone = useSyncExternalStore(
    () => () => {},
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => "Asia/Kolkata",
  );
  return (
    <>
      <Field label="Restaurant name"><Input name="restaurantName" required minLength={2} maxLength={120} autoComplete="organization" /></Field>
      <CurrencyField key={zone} defaultValue={guessCurrency(zone)} />
      <input type="hidden" name="timezone" value={zone} />
      <Field label="Your name"><Input name="name" required minLength={2} maxLength={100} autoComplete="name" /></Field>
      <Field label="Email"><Input name="email" type="email" required maxLength={254} autoComplete="email" /></Field>
      <Field label="Password" hint="At least 8 characters"><Input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" /></Field>
    </>
  );
}
