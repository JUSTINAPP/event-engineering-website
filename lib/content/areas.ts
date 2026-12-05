/**
 * Areas for the portfolio's location filter. Project locations are free text
 * ("ANZ Stadium – Sydney"), so each is grouped by the places it mentions.
 */
const AREAS: [name: string, places: RegExp][] = [
  [
    "Sydney",
    /sydney|bondi|rhodes|blacktown|cabramatta|parramatta|chatswood|ultimo|wynyard|martin place|barangaroo|\bmca\b|australian museum|\bqvb\b|\b(?:haymarket|eveleigh|chippendale|moore park|the rocks|darlinghurst|paddington|zetland|liverpool|potts point|dawes point|brookvale|oakhurst|alexandria|redfern|surry hills|newtown|pyrmont|manly|marrickville|darling harbour|circular quay), NSW\b/i,
  ],
  ["Regional NSW", /wollongong|shellharbour|newcastle/i],
  ["Victoria", /melbourne|(?<!queen )victoria|natimuk|geelong|(?:^|[,;] )VIC\b/i],
  ["Queensland", /queensland|brisbane|gold coast|woodford|birdsville|(?:^|[,;] )QLD\b/i],
  ["Western Australia", /perth|western australia|(?:^|[,;] )WA\b/i],
  ["South Australia", /adelaide|south australia|(?:^|[,;] )SA\b/i],
  ["Tasmania", /tasmania|hobart|(?:^|[,;] )TAS\b/i],
  ["ACT", /canberra|(?:^|[,;] )ACT\b/i],
  ["Northern Territory", /darwin|northern territory|(?:^|[,;] )NT\b/i],
  ["Overseas", /new zealand|auckland|fiji|qatar|germany|scotland|south africa|namibia/i],
];

/** Areas a location is in. A place not listed above is its own area, named by its last part ("Oval – Dubbo" is "Dubbo"). */
export function areasOf(location: string | null | undefined): string[] {
  if (!location) return [];
  const areas = AREAS.filter(([, places]) => places.test(location)).map(([name]) => name);
  return areas.length ? areas : [location.split(/\s–\s|,/).pop()!.trim()];
}
