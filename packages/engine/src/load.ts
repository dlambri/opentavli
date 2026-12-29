import type { Variant } from '@opentavli/rules';
import { EVALUATORS, type Evaluator } from './evaluator.ts';
import { openNetwork, type NetworkFile } from './network.ts';

type Loader = () => Promise<{ network: NetworkFile }>;

/** The networks that beat the heuristics. Each is a file of its own that loads on first use. */
export const NETWORKS: Partial<Record<Variant, Loader>> = {
  portes: () => import('./networks/portes.ts'),
  plakoto: () => import('./networks/plakoto.ts'),
  fevga: () => import('./networks/fevga.ts'),
};

/** The network of a variant, or its heuristics if there is none or it cannot be used. */
export async function loadEvaluator(
  variant: Variant,
  load: Loader | undefined = NETWORKS[variant],
): Promise<Evaluator> {
  if (!load) return EVALUATORS[variant];
  try {
    const network = openNetwork((await load()).network);
    if (network.variant === variant) return network;
  } catch {
    // It could not be downloaded, or is damaged. The heuristics are always there.
  }
  return EVALUATORS[variant];
}
