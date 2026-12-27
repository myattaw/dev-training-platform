/*
 * Builders for the AWS Solutions Architecture skills: single-answer design
 * scenarios, exam-style multiple response ("Select TWO."), and the occasional
 * fill-in-the-configuration question. Artifacts (requirement lists, policies,
 * route tables, cost tables) are shown as text; nothing runs against AWS, so
 * every key is reviewed by hand.
 */
export {
  configBlankFamily,
  scenarioFamily,
  type ConfigBlankVariant,
  type ScenarioVariant,
  type SelectVariant,
} from '../aws/builders';
export { selectFamily } from '../aws-foundations/builders';
