import type { QuestionDifficulty, QuestionSource } from '@pracstack/content-model';
import { family, seededShuffle, type FamilyQuestion } from '../family';
import { text } from '../helpers';
import type { SelectVariant } from '../aws/builders';

export { scenarioFamily, type ScenarioVariant, type SelectVariant } from '../aws/builders';

/*
 * AWS Cloud Foundations question builders. Questions are original scenario and
 * recognition items written against the public exam objectives; nothing runs
 * against AWS, so every key is reviewed by hand.
 */

const COUNT_WORDS = ['ZERO', 'ONE', 'TWO', 'THREE', 'FOUR'];

/**
 * A multiple-response question in the certification style: the prompt says how
 * many options are correct ("Select TWO."), there are at least five options,
 * and every option is unambiguously right or wrong. In a mock exam all correct
 * options (and no others) must be selected for the question to count.
 */
export const selectFamily = (
  id: string,
  difficulty: QuestionDifficulty,
  hint: string,
  variants: readonly SelectVariant[],
): QuestionSource[] =>
  family(id, variants, (v): FamilyQuestion => {
    if (v.right.length < 2 || v.right.length > 4) {
      throw new Error(`${id}-${v.key}: a multiple-response question needs 2 to 4 correct options`);
    }
    if (v.right.length + v.wrong.length < 5) {
      throw new Error(`${id}-${v.key}: a multiple-response question needs at least 5 options`);
    }
    const texts = seededShuffle([...v.right, ...v.wrong], `${id}-${v.key}`);
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const options = texts.map((t, i) => ({ id: ids[i] ?? `o${i}`, text: t }));
    return {
      difficulty: v.difficulty ?? difficulty,
      format: 'multiple-choice',
      prompt: text(`${v.question} (Select ${COUNT_WORDS[v.right.length]}.)`),
      ...(v.code ? { code: v.code } : {}),
      options,
      selection: 'multiple',
      answer: { correct: options.filter((o) => v.right.includes(o.text)).map((o) => o.id) },
      hints: [v.hint ?? hint],
      explanation: text(v.why),
    };
  });
