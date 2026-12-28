/*
 * Builders for the AWS Cloud Operations skills: single-answer scenarios,
 * exam-style multiple response ("Select TWO."), and the occasional
 * fill-in-the-configuration question. Artifacts (alarm definitions, metric
 * summaries, log excerpts, templates, policies, route tables) are shown as
 * text; nothing runs against AWS, so every key is reviewed by hand.
 */
export {
  configBlankFamily,
  scenarioFamily,
  type ConfigBlankVariant,
  type ScenarioVariant,
  type SelectVariant,
} from '../aws/builders';
export { selectFamily } from '../aws-foundations/builders';
