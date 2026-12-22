/**
 * The inks of the school-zone project's predicted-probability steps on the general home's map, lowest to highest: one red
 * from light to dark, so a darker place always reads as a higher probability. The drawing script (scripts/assets/risk-map.mjs)
 * paints the picture with them and the map's key (RiskMap.astro) repeats them.
 */
export const RISK_STEPS = ['#EA9C8A', '#DB6450', '#C4301F', '#8F130B', '#420704'] as const;
