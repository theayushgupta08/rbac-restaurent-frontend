"use client";

import { useParams } from "next/navigation";
import useSWR from "swr";
import { AuthForm } from "@/components/auth-form";
import { AuthPage } from "@/components/auth-page";
import { Field, Input, Loading } from "@/components/ui";
import { api } from "@/lib/api";
import { ROLE_LABEL, ROLE_SUMMARY } from "@/lib/format";
import type { Role } from "@/lib/types";

export default function JoinPage() {
  const { token } = useParams<{ token: string }>();
  const path = `/public/invites/${token}`;
  const { data, error } = useSWR(path, api.get<{ name: string; role: Role; restaurantName: string }>, {
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
    shouldRetryOnError: false,
  });
  if (error) return <AuthPage title="This invite does not work" text={error.message}>{null}</AuthPage>;
  if (!data) return <Loading label="Opening your invite" />;
  return (
    <AuthPage title={`Join ${data.restaurantName}`} text={`You are joining as ${ROLE_LABEL[data.role]}. ${ROLE_SUMMARY[data.role]}.`}>
      <AuthForm path={`${path}/accept`} submit="Join the team">
        <Field label="Your name"><Input name="name" required minLength={2} maxLength={100} defaultValue={data.name} autoComplete="name" /></Field>
        <Field label="Email"><Input name="email" type="email" required autoComplete="email" /></Field>
        <Field label="Password" hint="Choose one with at least 8 characters. If you already have an account, use its password.">
          <Input name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
        </Field>
      </AuthForm>
    </AuthPage>
  );
}
