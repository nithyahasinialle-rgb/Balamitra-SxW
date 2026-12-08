/**
 * Adapter for an automated image-analysis model.
 *
 * NO model is enabled. Balamitra does not ship, call or imitate one, because no clinically validated model and
 * dataset for child visual screening is available to us. This stays a stub on purpose, so the pipeline is honest:
 * the report says "automated model: not enabled" and every finding comes from the worker's structured checklist.
 *
 * To enable a validated model later, return { available: true, name, version, validation, findings: [...] } from
 * analyse(). The route already records the model block with every observation.
 */
async function analyse(/* { imageDataUrl, category, ageMonths } */) {
  return {
    available: false,
    name: null,
    note: "No clinically validated image-analysis model is enabled. Findings come from the worker's checklist. Nothing here is a diagnosis."
  };
}
module.exports = { analyse };
