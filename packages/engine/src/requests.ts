import type { Dice, GameState, Player, Turn, Variant } from '@opentavli/rules';
import { analyseTurn, bestTurns, type PlayedTurn, type TurnAnalysis } from './analysis.ts';
import { acceptsResignation, chooseTurn, type Level } from './levels.ts';
import type { Engine } from './search.ts';

/** What a worker can be asked. Everything in it is plain data. */
export interface EngineTasks {
  /** The bot's turn. */
  choose: { input: { state: GameState; dice: Dice; level: Level }; output: Turn };
  acceptsResignation: { input: { state: GameState; bot: Player }; output: boolean };
  /** The best turns for a roll, best first. */
  best: {
    input: { state: GameState; dice: Dice };
    output: { steps: Turn; equity: number }[];
  };
  /** The points that the player to roll wins on average. */
  value: { input: { state: GameState }; output: number };
  analyse: { input: PlayedTurn; output: TurnAnalysis };
  /** Which evaluator judges the positions of a variant. */
  name: { input: { variant: Variant }; output: string };
}

export type EngineTask = keyof EngineTasks;
export type EngineRequest = {
  [T in EngineTask]: { id: number; task: T; input: EngineTasks[T]['input'] };
}[EngineTask];
export type EngineAnswer = { id: number; output: unknown } | { id: number; error: string };

function run(engine: Engine, request: EngineRequest, random: () => number): unknown {
  switch (request.task) {
    case 'choose': {
      const { state, dice, level } = request.input;
      return chooseTurn(engine, state, dice, level, random);
    }
    case 'acceptsResignation':
      return acceptsResignation(engine, request.input.state, request.input.bot);
    case 'best':
      return bestTurns(engine, request.input.state, request.input.dice).map(
        ({ steps, equity }) => ({ steps, equity }),
      );
    case 'value':
      return engine.value(request.input.state, request.input.state.turn, 1);
    case 'analyse':
      return analyseTurn(engine, request.input);
    case 'name':
      return engine.evaluatorId(request.input.variant);
  }
}

/** The variant that a request is about. */
function variantOf({ input }: EngineRequest): Variant {
  if ('variant' in input) return input.variant;
  return 'state' in input ? input.state.variant : input.before.variant;
}

/**
 * Answers one request, in a Web Worker or a worker thread. The first request of a variant also
 * loads its network.
 */
export async function answer(
  engine: Engine,
  request: EngineRequest,
  random: () => number,
): Promise<EngineAnswer> {
  try {
    await engine.prepare(variantOf(request));
    return { id: request.id, output: run(engine, request, random) };
  } catch (error) {
    return { id: request.id, error: String(error) };
  }
}
