export const site = {
  name: "AI Form",
  description: "Collect feedback, then understand it.",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
};

export function publicFormUrl(slug: string) {
  return `${site.url}/f/${slug}`;
}
