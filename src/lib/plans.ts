/** Plan limits. Everyone is on the free beta plan for now. */
export const FREE_PLAN = {
  name: "Free beta",
  maxForms: 5,
} as const;

export class PlanLimitError extends Error {}

export const formLimitMessage = `You’ve reached the ${FREE_PLAN.maxForms}-form limit on the free beta. Delete a form to create a new one.`;
