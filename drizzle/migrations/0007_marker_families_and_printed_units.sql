-- Marker families: the two forms of one cell type (absolute count and percentage)
-- share a family_key, so screens can show them as one marker and count them once.
ALTER TABLE public.markers ADD COLUMN IF NOT EXISTS family_key text;
ALTER TABLE public.markers ADD COLUMN IF NOT EXISTS marker_form text NOT NULL DEFAULT 'single';
ALTER TABLE public.markers ADD COLUMN IF NOT EXISTS group_key text;
ALTER TABLE public.markers
  ADD CONSTRAINT markers_marker_form_check
  CHECK (marker_form IN ('absolute', 'percent', 'single'));

COMMENT ON COLUMN public.markers.family_key IS 'Shared id of a marker family (e.g. the absolute and percentage forms of one cell type); null for standalone markers.';
COMMENT ON COLUMN public.markers.marker_form IS 'absolute | percent for the two forms of a family, single for every other marker.';
COMMENT ON COLUMN public.markers.group_key IS 'Optional third-level group inside the sub-category (e.g. White Cell Differential inside Blood Count (CBC)).';

-- Printed form of a result: what the report actually said, kept next to the
-- catalogue-unit value so the screen can show both, plus the laboratory's own
-- comment section (never sent to the AI).
ALTER TABLE public.test_results ADD COLUMN IF NOT EXISTS printed_value numeric;
ALTER TABLE public.test_results ADD COLUMN IF NOT EXISTS printed_unit text;
ALTER TABLE public.test_results ADD COLUMN IF NOT EXISTS unit_note text;
ALTER TABLE public.test_results ADD COLUMN IF NOT EXISTS lab_comment text;

COMMENT ON COLUMN public.test_results.printed_value IS 'Value exactly as printed on the report, before any unit conversion.';
COMMENT ON COLUMN public.test_results.printed_unit IS 'Unit exactly as printed on the report, before normalisation or conversion.';
COMMENT ON COLUMN public.test_results.unit_note IS 'Short note shown when the printed unit was converted to the catalogue unit.';
COMMENT ON COLUMN public.test_results.lab_comment IS 'Comment / interpretation section written by the laboratory; shown to the member, never sent to the AI.';