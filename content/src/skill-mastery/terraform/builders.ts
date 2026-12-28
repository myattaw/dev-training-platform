/*
 * Builders for the Terraform skills: single-answer scenarios, multiple response
 * ("Select TWO."), and fill-in-the-configuration questions. Artifacts (HCL
 * configuration, CLI commands and their output, plan excerpts) are shown as
 * text: nothing is run, so every key is reviewed by hand.
 */
export {
  configBlankFamily,
  scenarioFamily,
  type ConfigBlankVariant,
  type ScenarioVariant,
  type SelectVariant,
} from '../aws/builders';
export { selectFamily } from '../aws-foundations/builders';
