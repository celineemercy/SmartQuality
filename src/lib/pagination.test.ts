import { expect, it } from 'vitest';
import { pages } from './pagination';

it('collects all filtered CSV rows across the API page boundary', async () => {
  const source = Array.from({ length: 2501 }, (_, id) => id);
  const result: number[] = [];
  for await (const page of pages(async (offset, size) => source.slice(offset, offset + size))) result.push(...page);
  expect(result).toHaveLength(2501);
  expect(result[0]).toBe(0);
  expect(result.at(-1)).toBe(2500);
});
