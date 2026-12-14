"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/input";
import {
  changePasswordAction,
  updatePreferencesAction,
  updateProfileAction,
  type AccountState,
} from "@/server/actions/account";

const Message = ({ state }: { state: AccountState }) =>
  state?.message ? (
    <p role="status" className={`text-sm ${state.ok ? "text-primary-700" : "text-danger"}`}>
      {state.message}
    </p>
  ) : null;

const Panel = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-lg border border-border bg-white p-5 shadow-card">
    <h2 className="mb-3 text-lg">{title}</h2>
    {children}
  </section>
);

export function ProfileForms({
  user,
}: {
  user: {
    name: string;
    email: string;
    phone: string | null;
    notifyEmail: boolean;
    notifySms: boolean;
    notifyWhatsapp: boolean;
  };
}) {
  const [profile, saveProfile, savingProfile] = useActionState(updateProfileAction, undefined);
  const [password, savePassword, savingPassword] = useActionState(changePasswordAction, undefined);
  const [prefs, savePrefs, savingPrefs] = useActionState(updatePreferencesAction, undefined);

  return (
    <div className="space-y-6">
      <Panel title="Profile">
        <form action={saveProfile} className="space-y-3" noValidate>
          <p className="text-sm text-neutral-500">{user.email}</p>
          <Field
            id="name"
            label="Full name"
            defaultValue={user.name}
            error={profile?.fieldErrors?.name}
          />
          <Field
            id="phone"
            label="Mobile number (optional)"
            defaultValue={user.phone ?? ""}
            error={profile?.fieldErrors?.phone}
          />
          <Button type="submit" loading={savingProfile}>
            Save profile
          </Button>
          <Message state={profile} />
        </form>
      </Panel>
      <Panel title="Password">
        <form action={savePassword} className="space-y-3" noValidate>
          <Field
            id="currentPassword"
            label="Current password"
            type="password"
            autoComplete="current-password"
            error={password?.fieldErrors?.currentPassword}
          />
          <Field
            id="newPassword"
            label="New password"
            type="password"
            autoComplete="new-password"
            error={password?.fieldErrors?.newPassword}
          />
          <Button type="submit" loading={savingPassword}>
            Change password
          </Button>
          <Message state={password} />
        </form>
      </Panel>
      <Panel title="Notification preferences">
        <form action={savePrefs} className="space-y-3">
          <p className="text-sm text-neutral-500">Simulated only: no messages are sent.</p>
          {(
            [
              ["notifyEmail", "Email"],
              ["notifySms", "SMS"],
              ["notifyWhatsapp", "WhatsApp"],
            ] as const
          ).map(([name, label]) => (
            <label key={name} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name={name}
                defaultChecked={user[name]}
                key={String(user[name])}
                className="h-4 w-4 accent-primary-600"
              />
              {label}
            </label>
          ))}
          <Button type="submit" loading={savingPrefs}>
            Save preferences
          </Button>
          <Message state={prefs} />
        </form>
      </Panel>
    </div>
  );
}
