"use client";
// The short form: only the contact name, phone, map pin, capacity and boys/girls are required.
// Owners use it for their own housing unit; admins use it for an owner, with or without a login for them.
import { useState } from "react";
import { quickAdd } from "@/lib/actions/admin";
import { createListing } from "@/lib/actions/owner";
import { AREAS, RENT_BASES, RENT_BASIS_LABEL } from "@/lib/constants";
import { ActionForm, Field, FieldError, SubmitButton } from "./forms";
import { PinField } from "./pin-field";
import { Input, Label, Select, Textarea } from "./ui";
import { Choice } from "./wizard";

export function QuickListingForm({ admin = false, name, phone }: { admin?: boolean; name?: string; phone?: string }) {
  const [login, setLogin] = useState(admin);
  return (
    <ActionForm action={admin ? quickAdd : createListing} className="space-y-6">
      {admin && (
        <section className="space-y-4">
          <div>
            <Label>Does the owner get their own login?</Label>
            <div className="grid gap-2 sm:grid-cols-2">
              {([["new", "Yes, create an account", "They can sign in and edit it themselves"], ["none", "No, we manage it", "They can claim it later with a code"]] as const).map(([value, label, hint]) => (
                <label key={value} className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-300 bg-white p-3 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                  <input type="radio" name="account" value={value} checked={login === (value === "new")} onChange={() => setLogin(value === "new")} className="mt-0.5 accent-brand-600" />
                  <span><span className="font-medium text-slate-900">{label}</span><span className="block text-xs text-slate-500">{hint}</span></span>
                </label>
              ))}
            </div>
          </div>
          {login && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="username" label="Username" hint="3 to 20 letters, numbers or underscores">
                <Input id="username" name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={20} />
              </Field>
              <Field name="password" label="Password" hint="At least 6 characters. Give it to the owner now: you can change it later, but not see it again.">
                <Input id="password" name="password" autoComplete="off" autoCapitalize="none" spellCheck={false} />
              </Field>
            </div>
          )}
        </section>
      )}

      <section className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="contact_name" label={admin ? "Owner's name" : "Your name"}>
            <Input id="contact_name" name="contact_name" defaultValue={name} maxLength={60} />
          </Field>
          <Field name="phone" label="Phone number">
            <Input id="phone" name="phone" inputMode="tel" placeholder="07X XXX XXXX" defaultValue={phone} />
          </Field>
          <Field name="total_beds" label="How many people can stay?" hint="In the whole bodim">
            <Input id="total_beds" name="total_beds" type="number" inputMode="numeric" min={1} max={60} />
          </Field>
          <Field name="area" label="Area" optional={!admin || !login}>
            <Select id="area" name="area" defaultValue="">
              <option value="">Choose an area</option>
              {AREAS.map((a) => <option key={a}>{a}</option>)}
            </Select>
          </Field>
        </div>
        <div>
          <Label>Who can stay?</Label>
          <Choice name="gender_policy" options={[
            { value: "male", label: "Boys" }, { value: "female", label: "Girls" }, { value: "mixed", label: "Mixed", hint: "Boys and girls" },
          ]} />
          <FieldError name="gender_policy" />
        </div>
        <div>
          <Label>Where is it on the map?</Label>
          <PinField />
        </div>
      </section>

      <section className="space-y-4 border-t border-slate-100 pt-5">
        <div>
          <h2 className="font-semibold text-slate-900">If you know it now</h2>
          <p className="text-sm text-slate-500">Everything here can wait. Students see &quot;not given yet&quot; until it&apos;s added.</p>
        </div>
        <Field name="description" label={admin ? "What did the owner tell you?" : "Describe your bodim"} optional hint="Shown publicly. A few words are enough.">
          <Textarea id="description" name="description" rows={3} maxLength={2000} placeholder="e.g. 5 rooms upstairs, 2 bathrooms, water included, 10 minutes' walk to the campus" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field name="vacant_beds" label="Free places now" optional hint="Empty = all are free">
            <Input id="vacant_beds" name="vacant_beds" type="number" inputMode="numeric" min={0} max={60} />
          </Field>
          <Field name="price" label="Monthly price (Rs.)" optional>
            <Input id="price" name="price" type="number" inputMode="numeric" min={1000} step={500} />
          </Field>
          <Field name="rent_basis" label="Price is">
            <Select id="rent_basis" name="rent_basis" defaultValue="person">
              {RENT_BASES.map((b) => <option key={b} value={b}>{RENT_BASIS_LABEL[b]}</option>)}
            </Select>
          </Field>
        </div>
        <Field name="title" label="Bodim name" optional hint="Without one we write e.g. Girls' bodim in Hindagala">
          <Input id="title" name="title" maxLength={80} />
        </Field>
      </section>

      <div className="flex flex-wrap gap-2">
        <SubmitButton icon="check" name="intent" value="publish">{admin ? "Save and publish" : "Submit now"}</SubmitButton>
        <SubmitButton icon="arrowRight" variant="secondary" name="intent" value="more">Save and add more details</SubmitButton>
      </div>
    </ActionForm>
  );
}
