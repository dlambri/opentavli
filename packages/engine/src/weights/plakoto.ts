import type { Weights } from '../evaluator.ts';

/** Written by tools/fit.ts after 12000 games. The order is `FEATURES` in features.ts. */
export const weights: Weights = {
  contact: [
    0.0477, 1.046, 1.0669, 1.3979, 0.3553, -0.694, -0.2375, 0.9936, -1.4102, 0.0474, 0.0765,
    -0.4072, -0.6045, 0.142, 0.0594, -0.6897, -0.0461,
  ],
  race: [
    0.0721, 0.3884, -0.0578, 0.0294, -0.7364, -0.275, -0.1192, -0.1414, 0, -0.0887, 0, 0.0685,
    -0.1333, -0.1847, 0, 0, 0,
  ],
};
