/*
 * Builders for the Kubernetes skills: single-answer scenarios, multiple
 * response ("Select TWO."), and fill-in-the-manifest questions. Artifacts
 * (manifests, kubectl commands and their output, events, logs) are shown as
 * text: PracStack has no cluster for learners, so nothing is run and every key
 * is reviewed by hand.
 */
export {
  configBlankFamily,
  scenarioFamily,
  type ConfigBlankVariant,
  type ScenarioVariant,
  type SelectVariant,
} from '../aws/builders';
export { selectFamily } from '../aws-foundations/builders';
