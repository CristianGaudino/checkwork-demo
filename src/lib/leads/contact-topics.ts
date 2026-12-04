import { PRODUCT_LABELS, type FinanceProduct } from "@/lib/finance/finance.config";
import { OPENING_HOURS } from "@/lib/site";

// The guided contact form (#176): what the buyer needs, a few taps about it, how to reach them. No zod here: the form imports this file,
// and schema.ts, the dealer's email and the leads list read the same words.

export const TOPICS = [
  { id: "buying", label: "Buying a car", subject: "Buying" },
  { id: "selling", label: "Selling or trading in my car", subject: "Selling" },
  { id: "finance", label: "Finance", subject: "Finance" },
  { id: "service", label: "Service or repair", subject: "Service" },
  { id: "bought", label: "A car I bought from you", subject: "Aftersales" }, // filed in Aftersales
  { id: "other", label: "Something else", subject: "Message" },
] as const satisfies readonly { id: string; label: string; subject: string }[];
export type TopicId = (typeof TOPICS)[number]["id"];
export const TOPIC_IDS = TOPICS.map((t) => t.id) as [TopicId, ...TopicId[]];

type Opt = { value: string; label: string };
const opts = (...pairs: string[][]): Opt[] => pairs.map(([value, label]) => ({ value, label }));

// The callback times the dealer is open for (#299): Evening (after 6pm) only when some day closes later than 6pm.
export const callbackTimes = (hours: { closes?: string }[] = OPENING_HOURS) =>
  opts(["morning", "Morning"], ["afternoon", "Afternoon"], ...(hours.some((h) => h.closes && h.closes > "18:00") ? [["evening", "Evening"]] : []));

// The tap questions, by the key they are stored under.
export const CHOICES = {
  timing: opts(["this-week", "This week"], ["this-month", "This month"], ["looking", "Just looking"]),
  hasTradeIn: opts(["yes", "Yes"], ["no", "No"]),
  serviceNeed: opts(["service-due", "Service due"], ["warning-light", "Warning light"], ["noise", "A noise"], ["tyres", "Tyres"], ["nct", "NCT check"], ["other", "Something else"]),
  boughtWhen: opts(["month", "In the last month"], ["half-year", "1 to 6 months ago"], ["year", "6 to 12 months ago"], ["older", "Over a year ago"]),
  concern: opts(["fault", "A fault"], ["paperwork", "Paperwork"], ["warranty", "Warranty"], ["other", "Something else"]),
  urgency: opts(["cant-drive", "Can't be driven"], ["this-week", "This week"], ["next-week", "Next week"], ["no-rush", "No rush"]),
  contactVia: opts(["call", "Call me"], ["whatsapp", "WhatsApp"], ["email", "Email me"]),
  contactWhen: callbackTimes(),
  // A trade-in's condition (#306): taps, so the dealer gets the same few answers from every seller.
  warningLights: opts(["none", "None"], ["engine", "Engine light"], ["other", "Another light"]),
  serviceHistory: opts(["full", "Full"], ["part", "Part"], ["none", "None"]),
  nctMonth: opts(...["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((m) => [m.toLowerCase(), m]), ["unsure", "Not sure"]),
  keys: opts(["1", "1"], ["2", "2"], ["3", "3 or more"]),
  damage: opts(["none", "None"], ["repaired", "Repaired"], ["not-repaired", "Not repaired"]),
} as const;
export type ChoiceKey = keyof typeof CHOICES;
// Which urgency answers each topic offers.
export const URGENCY_FOR: Record<"service" | "bought", string[]> = { service: ["this-week", "next-week", "no-rush"], bought: ["cant-drive", "this-week", "no-rush"] };

// The answers stored on a lead, besides the topic: what the dashboard shows as tags.
export type Answers = Partial<Record<"timing" | "hasTradeIn" | "serviceNeed" | "boughtWhen" | "concern" | "urgency" | "reg" | "contactVia" | "contactWhen", string>>;

const word = (key: ChoiceKey, v: string | undefined) => CHOICES[key].find((o) => o.value === v)?.label;
// "Can't be driven" reads as "can't be driven" in a line, but "NCT check" keeps its capitals.
const plain = (s: string) => (/^[A-Z]{2}/.test(s) ? s : s.toLowerCase());

// The words for a stored value, for the dealer's email and the lead's text.
export function readable(key: string, value: string): string {
  if (key === "topic") return TOPICS.find((t) => t.id === value)?.label ?? value;
  if (key === "whatsappOptIn") return "Yes";
  if (key === "product") return PRODUCT_LABELS[value as FinanceProduct] ?? value;
  return key in CHOICES ? (word(key as ChoiceKey, value) ?? value) : value;
}

// What the lead is about, short: "Buying", "this week", "trade-in". Never the registration or any contact detail.
export function topicBits(a: Answers): string[] {
  const bits = [
    word("serviceNeed", a.serviceNeed),
    word("concern", a.concern),
    word("timing", a.timing),
    word("urgency", a.urgency),
    a.hasTradeIn === "yes" ? "Trade-in" : undefined,
  ].filter((s): s is string => Boolean(s));
  return bits.map(plain);
}
// "Service: warning light, this week": the dealer's email subject.
export const topicSubject = (topic: string | undefined, a: Answers): string | undefined => {
  const t = TOPICS.find((x) => x.id === topic);
  return t && [t.subject, topicBits(a).join(", ")].filter(Boolean).join(": ");
};
// Answered "can't be driven" or "this week": to be answered first.
