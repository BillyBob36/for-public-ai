// Country codes as they appear on car plates. Only the ones that differ from ISO 3166 are listed.
const PLATES: Record<string, string> = {
  AE: 'UAE',
  AT: 'A',
  AU: 'AUS',
  BE: 'B',
  CA: 'CDN',
  DE: 'D',
  EE: 'EST',
  ES: 'E',
  FI: 'FIN',
  FR: 'F',
  GB: 'UK',
  HU: 'H',
  ID: 'RI',
  IE: 'IRL',
  IN: 'IND',
  IT: 'I',
  JP: 'J',
  KR: 'ROK',
  LU: 'L',
  MY: 'MAL',
  NO: 'N',
  PH: 'RP',
  PT: 'P',
  SE: 'S',
  SG: 'SGP',
  SI: 'SLO',
  TH: 'T',
  US: 'USA',
};

export function plateFor(country: string): string {
  const iso = country.trim().toUpperCase();
  return PLATES[iso] ?? iso;
}
