// The fields and buttons of the login and sign-up pages, which have the landing page's colours and square corners.

const BOX = "h-12 w-full border border-ink/25 bg-light text-ink transition-colors hover:border-ink/55";
const ANY_BUTTON = "flex cursor-pointer items-center justify-center gap-2.5 text-[16px] font-medium";

export const AUTH_FIELD = `${BOX} px-3.5 text-[16px] placeholder:text-ink/65 autofill:shadow-[inset_0_0_0_3rem_var(--color-light)] focus-visible:border-ground focus-visible:-outline-offset-1! focus-visible:outline-ground!`;
export const AUTH_QUIET_BUTTON = `${BOX} ${ANY_BUTTON}`;
export const AUTH_BUTTON = `h-12 w-full bg-ground text-light transition-colors hover:bg-deep disabled:pointer-events-none disabled:opacity-60 ${ANY_BUTTON}`;
export const AUTH_PROBLEM = "text-[14px] leading-6 text-problem empty:hidden";
