export type FormFieldType = "text" | "email" | "number" | "textarea" | "select" | "file";

export type FormField = {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  options?: string[];
};

export type FormDefinition = {
  id: string;
  title: string;
  description: string;
  active: boolean;
  fields: FormField[];
};

export const DUMMY_FORMS: FormDefinition[] = [
  {
    id: "pre-seed",
    title: "Pre-Seed Core Intake",
    description: "Founder, thesis fit, and early validation for pre-seed opportunities.",
    active: true,
    fields: [
      { id: "founder_name", label: "Founder name", type: "text", required: true, placeholder: "Enter your full name" },
      { id: "email", label: "Email", type: "email", required: true, placeholder: "founder@startup.com" },
      { id: "company_name", label: "Company name", type: "text", required: true, placeholder: "Acme Labs" },
      {
        id: "problem",
        label: "What problem are you solving?",
        type: "textarea",
        required: true,
        placeholder: "Describe the customer pain and why now.",
      },
      {
        id: "stage",
        label: "Current stage",
        type: "select",
        required: true,
        options: ["Idea", "MVP", "Pilot", "Revenue"],
      },
      { id: "pitch_deck", label: "Pitch deck", type: "file", required: true },
    ],
  },
  {
    id: "deeptech",
    title: "DeepTech Discovery Form",
    description: "Capture defensibility, IP, and commercialization readiness for deeptech deals.",
    active: true,
    fields: [
      { id: "founder_name", label: "Founder name", type: "text", required: true, placeholder: "Enter your full name" },
      { id: "email", label: "Email", type: "email", required: true, placeholder: "founder@startup.com" },
      { id: "company_name", label: "Company name", type: "text", required: true, placeholder: "Quantum Forge" },
      {
        id: "core_technology",
        label: "Core technology and defensibility",
        type: "textarea",
        required: true,
        placeholder: "Explain core innovation, IP, and technical moat.",
      },
      {
        id: "trl",
        label: "TRL band",
        type: "select",
        required: false,
        options: ["TRL 1-3", "TRL 4-6", "TRL 7-9"],
      },
      { id: "pitch_deck", label: "Pitch deck", type: "file", required: true },
    ],
  },
  {
    id: "seed-growth",
    title: "Seed Growth Intake",
    description: "For teams with traction, growth metrics, and a clear raise plan.",
    active: true,
    fields: [
      { id: "founder_name", label: "Founder name", type: "text", required: true, placeholder: "Enter your full name" },
      { id: "email", label: "Email", type: "email", required: true, placeholder: "founder@startup.com" },
      { id: "company_name", label: "Company name", type: "text", required: true, placeholder: "Nova Commerce" },
      {
        id: "traction",
        label: "Recent traction",
        type: "textarea",
        required: true,
        placeholder: "Share key metrics: growth, customers, revenue.",
      },
      { id: "monthly_revenue", label: "Monthly revenue (USD)", type: "number", required: false, placeholder: "12000" },
      { id: "pitch_deck", label: "Pitch deck", type: "file", required: true },
    ],
  },
];

export function getFormById(formId: string) {
  return DUMMY_FORMS.find((form) => form.id === formId) || null;
}

