"use client";

import { useState, type FormEvent } from "react";
import type { ExportCopy } from "@/lib/export-copy";
import type { Locale } from "@/lib/i18n";

type Status = "idle" | "submitting" | "success" | "error";

const field =
  "h-12 w-full rounded-sm border border-line-inverse bg-cream-050/10 px-4 text-body-md text-cream-050 outline-none placeholder:text-cream-050/40 focus-visible:border-gold-500";
const label = "text-body-sm text-cream-050/80";

export function ExportInquiryForm({ copy, locale }: { copy: ExportCopy["form"]; locale: Locale }) {
  const [status, setStatus] = useState<Status>("idle");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setStatus("submitting");
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/wholesale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: form.get("company"),
          workEmail: form.get("email"),
          contactName: form.get("contactName"),
          country: form.get("country"),
          businessType: form.get("businessType"),
          interests: form.getAll("interests"),
          volume: form.get("volume"),
          messenger: form.get("messenger"),
          message: form.get("message"),
          locale,
        }),
      });
      if (!response.ok) throw new Error("Request failed");
      setStatus("success");
      formElement.reset();
    } catch {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-md bg-cream-050 p-6 text-body-md text-green-900" role="status">
        {copy.success}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-5 sm:grid-cols-2">
      <div className="flex flex-col gap-1">
        <label htmlFor="ex-company" className={label}>{copy.companyLabel}</label>
        <input id="ex-company" name="company" type="text" required autoComplete="organization" className={field} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="ex-contactName" className={label}>{copy.contactNameLabel}</label>
        <input id="ex-contactName" name="contactName" type="text" required autoComplete="name" className={field} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="ex-email" className={label}>{copy.emailLabel}</label>
        <input id="ex-email" name="email" type="email" required autoComplete="email" className={field} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="ex-country" className={label}>{copy.countryLabel}</label>
        <input id="ex-country" name="country" type="text" required autoComplete="country-name" className={field} />
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="ex-businessType" className={label}>{copy.businessTypeLabel}</label>
        <select id="ex-businessType" name="businessType" required defaultValue="" className={`${field} [&>option]:text-ink-900`}>
          <option value="" disabled>{copy.selectPlaceholder}</option>
          {copy.businessTypes.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="ex-volume" className={label}>{copy.volumeLabel}</label>
        <select id="ex-volume" name="volume" required defaultValue="" className={`${field} [&>option]:text-ink-900`}>
          <option value="" disabled>{copy.selectPlaceholder}</option>
          {copy.volumes.map((option) => (
            <option key={option} value={option}>{option}</option>
          ))}
        </select>
      </div>
      <fieldset className="flex flex-col gap-2 sm:col-span-2">
        <legend className={`${label} mb-2`}>{copy.interestLabel}</legend>
        <div className="flex flex-wrap gap-3">
          {copy.interests.map((option) => (
            <label
              key={option}
              className="flex cursor-pointer items-center gap-2 rounded-pill border border-line-inverse px-4 py-2 text-body-sm text-cream-050 has-[:checked]:border-gold-500 has-[:checked]:bg-gold-500/15"
            >
              <input type="checkbox" name="interests" value={option} className="accent-gold-500" />
              {option}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label htmlFor="ex-messenger" className={label}>{copy.messengerLabel}</label>
        <input id="ex-messenger" name="messenger" type="text" placeholder={copy.messengerPlaceholder} className={field} />
      </div>
      <div className="flex flex-col gap-1 sm:col-span-2">
        <label htmlFor="ex-message" className={label}>{copy.messageLabel}</label>
        <textarea
          id="ex-message"
          name="message"
          rows={4}
          maxLength={3000}
          placeholder={copy.messagePlaceholder}
          className={`${field} h-auto py-3`}
        />
      </div>
      {status === "error" && (
        <p className="text-body-sm text-gold-300 sm:col-span-2" role="alert">
          {copy.error}
        </p>
      )}
      <button
        type="submit"
        disabled={status === "submitting"}
        className="inline-flex h-12 items-center justify-center rounded-pill bg-gold-500 px-8 text-body-md font-medium text-ink-900 transition-colors duration-150 ease-brand hover:bg-gold-600 disabled:opacity-60 sm:col-span-2 sm:justify-self-start"
      >
        {status === "submitting" ? copy.submitting : copy.submit}
      </button>
    </form>
  );
}
