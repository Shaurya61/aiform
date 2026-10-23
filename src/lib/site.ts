export const site = {
  name: "Sayso",
  tagline: "Know what your customers are really saying.",
  description:
    "Sayso is a form builder with an AI analyst built in. Collect feedback, ask questions in plain language, and get answers backed by your customers’ own words.",
  url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
};

export function publicFormUrl(slug: string) {
  return `${site.url}/f/${slug}`;
}
