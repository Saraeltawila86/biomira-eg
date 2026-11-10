import { hasLimit } from "./referenceRange";

/**
 * Validation for the "Review Extracted Results" screen.
 * Returns a map of field -> i18n key describing what is still missing.
 */
export function resultErrors(result) {
  const errors = {};
  const rawValue = result?.value;
  if (rawValue === "" || rawValue == null || !isFinite(Number(rawValue))) {
    errors.value = "scan.valueRequired";
  }
  if (!String(result?.unit || "").trim()) {
    errors.unit = "scan.unitRequired";
  }
  // At least one limit (lower or upper) is mandatory.
  if (!hasLimit(result)) {
    errors.ref = "scan.refRequired";
  }
  return errors;
}

export function countInvalid(results) {
  return (results || []).filter((r) => Object.keys(resultErrors(r)).length > 0).length;
}