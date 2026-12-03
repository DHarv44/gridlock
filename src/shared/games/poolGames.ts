// The pool games a bar table plays (games/poolRules.ts has what they share): pick one at the table.
import { EIGHT_BALL } from './eightBall';
import { NINE_BALL } from './nineBall';
import { newPoolGame, type PoolGame, type PoolKind, type PoolRules } from './poolRules';

export const POOL_RULES: Record<PoolKind, PoolRules> = { '8ball': EIGHT_BALL, '9ball': NINE_BALL };
export const POOL_KINDS = Object.keys(POOL_RULES) as PoolKind[];
export const isPoolKind = (k: unknown): k is PoolKind => typeof k === 'string' && k in POOL_RULES;

/** A fresh game of `kind`, racked, `first` to break. */
export function newPool(kind: PoolKind, rand: () => number, first: number): PoolGame {
  return newPoolGame(kind, POOL_RULES[kind].rack(rand), first);
}
