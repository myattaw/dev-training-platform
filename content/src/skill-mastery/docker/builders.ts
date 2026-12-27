/*
 * Builders for the Docker and containers skills: single-answer scenarios,
 * multiple response ("Select TWO."), and fill-in-the-configuration questions.
 * Artifacts (Dockerfiles, Compose files, command output) are shown as text:
 * PracStack has no container sandbox for learners, so nothing is run and every
 * key is reviewed by hand.
 */
export {
  configBlankFamily,
  scenarioFamily,
  type ConfigBlankVariant,
  type ScenarioVariant,
  type SelectVariant,
} from '../aws/builders';
export { selectFamily } from '../aws-foundations/builders';
