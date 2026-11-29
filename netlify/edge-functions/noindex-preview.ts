// Protège les prévisualisations (Deploy Preview, branch deploy, brouillons) contre l'indexation.
// En production (context === "production"), la réponse n'est pas modifiée.
import type { Config, Context } from "@netlify/edge-functions";

const PROD_HOSTS = new Set(["afimconsulting.com", "www.afimconsulting.com"]);

export default async (request: Request, context: Context) => {
  const response = await context.next();
  // Double sécurité : jamais de noindex sur le domaine de production
  if (context.deploy?.context === "production" || PROD_HOSTS.has(new URL(request.url).hostname)) return response;
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
};

// Pages HTML uniquement (les ressources statiques ne déclenchent pas la fonction)
export const config: Config = { path: "/*", excludedPath: ["/assets/*", "/blog/assets/*", "/*.xml", "/*.txt", "/*.webmanifest"] };
