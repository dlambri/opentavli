import type { Weights } from '../evaluator.ts';

/** Written by tools/fit.ts after 12000 games. The order is `FEATURES` in features.ts. */
export const weights: Weights = {
  contact: [
    0.0234, 1.5729, 1.9248, 2.462, -0.6172, -0.7006, -0.25, 1.1089, -0.5219, 0.0952, -0.209, 0.241,
    0.0386, -0.1203, -0.1507,
  ],
  race: [
    0.078, 0.5584, 0.1237, -0.0071, -0.0793, -0.2972, -0.0866, -0.2426, 0, -0.0186, 0, 0.1167, 0, 0,
    -0.0083,
  ],
};
