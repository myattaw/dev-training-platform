/*
 * Builders for the AWS developer (DVA-C03) skills: single-answer scenarios,
 * exam-style multiple response ("Select TWO."), and fill-in-the-configuration
 * questions. Artifacts (policies, templates, SDK code, logs) are shown as
 * text; nothing runs against AWS, so every key is reviewed by hand.
 */
export {
  configBlankFamily,
  scenarioFamily,
  type ConfigBlankVariant,
  type ScenarioVariant,
  type SelectVariant,
} from '../builders';
export { selectFamily } from '../../aws-foundations/builders';
