import type { Weights } from '../evaluator.ts';

/** Written by tools/fit.ts after 12000 games. The order is `FEATURES` in features.ts. */
export const weights: Weights = {
  contact: [
    0.0424, 0.6729, 0.8342, 0.526, 0.0771, -0.4179, -0.0561, 0.3219, -0.5424, 0.1748, -0.1927,
    0.2298, -0.0066, -0.188, -0.0718, -0.1569,
  ],
  race: [
    0.0772, 0.5144, 0.0009, -0.1057, -0.3036, -0.3526, -0.0825, -0.2853, 0, -0.0426, 0, 0.0373, 0,
    0, 0, -0.0216,
  ],
};
