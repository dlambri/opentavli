import type { Dice, MatchFormat, PlayAction, Player, RuleConfig, Turn } from '@opentavli/rules';
import { z } from 'zod';

const die = z.int().min(1).max(6);
export const diceSchema: z.ZodType<Dice> = z.tuple([die, die]);
export const stepsSchema: z.ZodType<Turn> = z
  .array(z.object({ from: z.int().min(1).max(25), to: z.int().min(0).max(24), die }))
  .max(4);
export const playerSchema: z.ZodType<Player> = z.union([z.literal(0), z.literal(1)]);
export const resignPointsSchema = z.union([z.literal(1), z.literal(2)]);

const variant = z.enum(['portes', 'plakoto', 'fevga']);
const target = z.union([z.literal(3), z.literal(5), z.literal(7)]);

export const matchFormatSchema: z.ZodType<MatchFormat> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('tavli'), target }),
  z.object({ type: z.literal('variant'), variant, target }),
  z.object({ type: z.literal('game'), variant }),
]);

export const ruleConfigSchema: z.ZodType<RuleConfig> = z.object({
  allowHitAndRunInHome: z.boolean(),
  allowBearOffWhilePinnedInHome: z.boolean(),
  afterDraw: z.enum(['replay', 'advance']),
  forbidStartQuadrantPrime: z.boolean(),
  forbidPrimeBeforeFullStack: z.boolean(),
});

export const playActionSchema: z.ZodType<PlayAction> = z.discriminatedUnion('type', [
  z.object({ type: z.literal('opening'), dice: diceSchema }),
  z.object({ type: z.literal('roll'), dice: diceSchema }),
  z.object({ type: z.literal('turn'), steps: stepsSchema }),
  z.object({ type: z.literal('next') }),
  z.object({ type: z.literal('resign'), player: playerSchema, points: resignPointsSchema }),
  z.object({ type: z.literal('answerResign'), player: playerSchema, accept: z.boolean() }),
  z.object({ type: z.literal('withdrawResign'), player: playerSchema }),
  z.object({ type: z.literal('resignMatch'), player: playerSchema }),
  z.object({ type: z.literal('timeout'), player: playerSchema }),
]);
