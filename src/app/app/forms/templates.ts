import { defaultFormSettings, defaultTheme, type FormSettings, type Theme } from "@/lib/forms/design";
import { defaultSettings, type FieldInput, type FieldSettings, type FieldType } from "@/lib/forms/fields";
import type { FormInput } from "@/lib/validators";

export type Template = FormInput & { id: string; name: string; summary: string; category: string };

function f<T extends FieldType>(
  type: T,
  label: string,
  extra: { required?: boolean; description?: string; settings?: Partial<FieldSettings<T>> } = {},
): FieldInput {
  return {
    type,
    label,
    description: extra.description ?? "",
    required: extra.required ?? false,
    settings: { ...defaultSettings(type), ...extra.settings },
  } as FieldInput;
}

function design(theme: Partial<Theme> = {}, settings: Partial<FormSettings> = {}) {
  return {
    theme: { ...defaultTheme, ...theme },
    settings: { ...defaultFormSettings, ...settings, thankYou: { ...defaultFormSettings.thankYou, ...settings.thankYou } },
  };
}

export const templates: Template[] = [
  {
    id: "blank",
    name: "Blank form",
    category: "Start from scratch",
    summary: "An empty canvas with one question.",
    title: "",
    description: "",
    fields: [f("short_text", "", { required: true })],
    ...design(),
  },
  {
    id: "contact",
    name: "Contact form",
    category: "Lead capture",
    summary: "Name, email and a message. Drop it on any website.",
    title: "Get in touch",
    description: "We usually reply within one business day.",
    fields: [
      f("short_text", "Your name", { required: true }),
      f("email", "Email", { required: true }),
      f("dropdown", "What’s this about?", { settings: { options: ["Sales", "Support", "Partnerships", "Something else"] } }),
      f("long_text", "Message", { required: true }),
    ],
    ...design({ accent: "#0E6BA8", background: "#EEF6FB", font: "rounded" }, { submitLabel: "Send message", thankYou: { title: "Message sent", message: "Thanks for reaching out. We’ll reply by email soon.", buttonLabel: "", buttonUrl: "" } }),
  },
  {
    id: "event",
    name: "Event registration",
    category: "Events",
    summary: "Sign-ups with sessions, dietary needs and a confirmation.",
    title: "Register for Build Week",
    description: "Three days of talks and workshops. Seats are limited.",
    fields: [
      f("short_text", "Full name", { required: true }),
      f("email", "Email", { required: true }),
      f("short_text", "Company"),
      f("multi_choice", "Which sessions will you attend?", { required: true, settings: { options: ["Day 1: Keynotes", "Day 2: Workshops", "Day 3: Demo day"] } }),
      f("single_choice", "Dietary requirements", { settings: { options: ["None", "Vegetarian", "Vegan", "Gluten-free"] } }),
      f("yes_no", "Can we add you to the attendee list?"),
    ],
    ...design({ accent: "#6D3FD6", background: "#F6F3FD", font: "sans", radius: "full" }, { submitLabel: "Register", thankYou: { title: "You’re registered", message: "A confirmation is on its way to your inbox.", buttonLabel: "", buttonUrl: "" } }),
  },
  {
    id: "nps",
    name: "Customer feedback (NPS)",
    category: "Feedback",
    summary: "Net Promoter Score with the reason behind it.",
    title: "How likely are you to recommend us?",
    description: "One question, plus a follow-up if you have a minute.",
    fields: [
      f("scale", "How likely are you to recommend us to a friend or colleague?", {
        required: true,
        settings: { min: 0, max: 10, minLabel: "Not at all likely", maxLabel: "Extremely likely" },
      }),
      f("long_text", "What’s the main reason for your score?"),
      f("multi_choice", "What do you use us for?", { settings: { options: ["Collecting feedback", "Registrations", "Lead capture", "Internal surveys"] } }),
    ],
    ...design({}, { layout: "focus", followUps: 1 }),
  },
  {
    id: "job",
    name: "Job application",
    category: "HR",
    summary: "Candidate details, links and screening questions across two pages.",
    title: "Apply: Frontend Engineer",
    description: "Remote, full-time. Takes about five minutes.",
    fields: [
      f("short_text", "Full name", { required: true }),
      f("email", "Email", { required: true }),
      f("phone", "Phone"),
      f("url", "LinkedIn or portfolio", { required: true }),
      f("section", "About your experience", { description: "Short answers are fine." }),
      f("number", "Years of professional experience", { required: true, settings: { min: 0, max: 50 } }),
      f("multi_choice", "Which of these have you shipped to production?", { settings: { options: ["React", "Next.js", "TypeScript", "Design systems", "Accessibility work"] } }),
      f("long_text", "Tell us about a project you’re proud of", { required: true }),
      f("date", "Earliest start date"),
    ],
    ...design({ accent: "#1A1D24", background: "#FFFFFF", font: "serif", radius: "none" }, { submitLabel: "Submit application", thankYou: { title: "Application received", message: "We review every application and will get back to you within a week.", buttonLabel: "", buttonUrl: "" } }),
  },
  {
    id: "product",
    name: "Product feedback",
    category: "Feedback",
    summary: "Find out what to build and fix next.",
    title: "Help shape what we build next",
    description: "",
    fields: [
      f("rating", "How useful is the product for your work?", { required: true }),
      f("single_choice", "How often do you use it?", { settings: { options: ["Every day", "A few times a week", "A few times a month", "Rarely"] } }),
      f("ranking", "Rank what we should improve first", { settings: { options: ["Speed", "Integrations", "Mobile app", "Reporting"] } }),
      f("long_text", "What would you miss most if it went away?"),
    ],
    ...design({ accent: "#E0552D", background: "#FFF6EF", font: "rounded", radius: "full" }, { followUps: 1 }),
  },
];
