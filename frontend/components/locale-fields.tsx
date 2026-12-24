import { Field, Select } from "./ui";

/** Must match SUPPORTED_CURRENCIES in the API. */
const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD", "NZD", "MYR", "SAR", "QAR", "LKR", "NPR", "BDT", "ZAR"];

const CURRENCY_BY_ZONE: Record<string, string> = {
  "Asia/Kolkata": "INR",
  "Asia/Calcutta": "INR",
  "Europe/London": "GBP",
  "Asia/Dubai": "AED",
  "Asia/Singapore": "SGD",
  "Asia/Kuala_Lumpur": "MYR",
  "Asia/Riyadh": "SAR",
  "Asia/Qatar": "QAR",
  "Asia/Colombo": "LKR",
  "Asia/Kathmandu": "NPR",
  "Asia/Dhaka": "BDT",
  "Pacific/Auckland": "NZD",
  "Africa/Johannesburg": "ZAR",
  "America/Toronto": "CAD",
  "America/Vancouver": "CAD",
};

export function guessCurrency(zone: string) {
  if (CURRENCY_BY_ZONE[zone]) return CURRENCY_BY_ZONE[zone];
  if (zone.startsWith("Australia/")) return "AUD";
  if (zone.startsWith("Europe/")) return "EUR";
  return "USD";
}

export function CurrencyField({ defaultValue }: { defaultValue: string }) {
  const names = new Intl.DisplayNames(undefined, { type: "currency" });
  return (
    <Field label="Currency">
      <Select name="currencyCode" defaultValue={defaultValue}>
        {CURRENCIES.map((code) => <option key={code} value={code}>{names.of(code)} ({code})</option>)}
      </Select>
    </Field>
  );
}

export function timezones(current: string) {
  const zones = Intl.supportedValuesOf("timeZone");
  return zones.includes(current) ? zones : [current, ...zones];
}
