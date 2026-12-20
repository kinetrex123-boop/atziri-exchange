// Atziri Exchange: plain texts for the price list, instead of empty rows or
// the raw error of the trade site.
import { tr } from "@/web/atziri-lang";
import type { RateLimiter } from "./RateLimiter";

/** A request to the trade site that takes longer is given up (ms) */
export const TRADE_TIMEOUT_MS = 15000;

/** Seconds before a queued request leaves, 0 when nothing is queued */
export function queueSeconds(
  limiters: Iterable<RateLimiter>,
  now = Date.now(),
): number {
  let ms = 0;
  for (const rl of limiters) {
    if (rl.queue.value > 0 && rl.stack.length > 0) {
      ms = Math.max(ms, rl.stack[0].releasedAt - now);
    }
  }
  return Math.ceil(ms / 1000);
}

/** Clear text of a trade error, the raw one when it is not a known case */
export function tradeErrorText(error: string): string {
  const retry = /^Retry after (\d+) seconds/.exec(error);
  if (retry) {
    return tr(
      `Trop de recherches. Réessaie dans ${retry[1]} s.`,
      `Too many searches. Try again in ${retry[1]} s.`,
    );
  }
  if (/rate limit/i.test(error)) {
    return tr(
      "Trop de recherches : le site de trade bloque un moment. Réessaie dans quelques minutes.",
      "Too many searches: the trade site is blocking for a while. Try again in a few minutes.",
    );
  }
  if (/timed out|timeout|aborted/i.test(error)) {
    return tr(
      "Le site de trade ne répond pas. Réessaie.",
      "The trade site does not answer. Try again.",
    );
  }
  return `Error: ${error}`;
}

/** Text shown in the list while it has no listing to show */
export function emptyListText(state: {
  loading: boolean;
  waitSeconds: number;
  total: number | undefined;
  rarityFilter: boolean;
}): string {
  if (state.loading) {
    return state.waitSeconds > 0
      ? tr(
          `Trop de recherches : annonces dans ${state.waitSeconds} s`,
          `Too many searches: listings in ${state.waitSeconds} s`,
        )
      : tr("Chargement des annonces…", "Loading listings…");
  }
  if (state.total) {
    return tr(
      "Annonces plus disponibles (vendues ou retirées)",
      "Listings no longer available (sold or removed)",
    );
  }
  return state.rarityFilter
    ? tr(
        "Aucune annonce. Clique la rareté pour chercher toutes les raretés.",
        "No listing. Click the rarity to search every rarity.",
      )
    : tr("Aucune annonce trouvée", "No listing found");
}
