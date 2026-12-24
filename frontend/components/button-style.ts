const BUTTON = {
  primary: "bg-brand text-white hover:bg-brand-deep",
  accent: "bg-turmeric text-ink hover:bg-[#ffc02e]",
  good: "bg-leaf text-white hover:bg-[#0a5f4c]",
  secondary: "border border-line bg-paper text-ink hover:border-brand-mid",
  ghost: "text-brand hover:bg-brand-wash",
  danger: "text-chili hover:bg-chili-wash",
};
const SIZE = {
  sm: "min-h-9 px-3 text-base",
  md: "min-h-11 px-4 text-base",
  lg: "min-h-13 px-6 text-lg",
};

export interface ButtonStyle {
  variant?: keyof typeof BUTTON;
  size?: keyof typeof SIZE;
}

export function buttonClass({ variant = "primary", size = "md" }: ButtonStyle = {}) {
  return `inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${BUTTON[variant]} ${SIZE[size]}`;
}
