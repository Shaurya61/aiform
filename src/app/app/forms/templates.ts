import type { FormInput } from "@/lib/validators";

export type Template = FormInput & { id: string; name: string; summary: string };

export const templates: Template[] = [
  {
    id: "blank",
    name: "Blank form",
    summary: "Start with one rating question and build from there.",
    title: "",
    description: "",
    questions: [{ type: "rating", label: "", options: [], required: true }],
  },
  {
    id: "csat",
    name: "Customer satisfaction",
    summary: "A quick score plus the reason behind it.",
    title: "How are we doing?",
    description: "Two quick questions. Your answers go straight to the team.",
    questions: [
      { type: "rating", label: "How satisfied are you with us overall?", options: [], required: true },
      { type: "long_text", label: "What’s the main reason for your score?", options: [], required: false },
    ],
  },
  {
    id: "product",
    name: "Product feedback",
    summary: "Find out what to build and fix next.",
    title: "Product feedback",
    description: "",
    questions: [
      { type: "rating", label: "How useful is the product for your work?", options: [], required: true },
      {
        type: "single_choice",
        label: "How often do you use it?",
        options: ["Every day", "A few times a week", "A few times a month", "Rarely"],
        required: true,
      },
      { type: "long_text", label: "What’s one thing you’d change?", options: [], required: false },
      { type: "long_text", label: "What would you miss most if it went away?", options: [], required: false },
    ],
  },
  {
    id: "onboarding",
    name: "Onboarding check-in",
    summary: "Spot where new customers get stuck.",
    title: "Onboarding check-in",
    description: "Takes about a minute. Tells us what to fix first.",
    questions: [
      { type: "rating", label: "How easy was it to get set up?", options: [], required: true },
      { type: "long_text", label: "What almost made you give up?", options: [], required: false },
      { type: "short_text", label: "What’s your role?", options: [], required: false },
    ],
  },
];
