"""Offline regression tests for ACS parsing, math, and request failure redaction."""
import sys
import unittest
import json
import tempfile
from pathlib import Path
from unittest.mock import patch
from urllib.error import URLError

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import fetch_housing_data as pipeline


class PipelineTests(unittest.TestCase):
    def test_sentinels_and_non_finite_values_fail(self):
        for value in [None, "null", "-999999999", "-666666666", "NaN", "inf"]:
            with self.subTest(value=value), self.assertRaises(ValueError):
                pipeline.parse_census_value(value)
        self.assertEqual(pipeline.parse_census_value("1200"), 1200)

    def test_ratio_and_zero_denominator(self):
        self.assertEqual(pipeline.build_affordability_pressure(1500, 60000), 30)
        with self.assertRaises(ValueError):
            pipeline.build_affordability_pressure(1500, 0)

    def test_network_error_does_not_expose_url(self):
        with patch.object(pipeline, "urlopen", side_effect=URLError("private-key-in-url")), patch.object(pipeline.time, "sleep"):
            with self.assertRaises(RuntimeError) as caught:
                pipeline.fetch_json("https://api.census.gov/")
            self.assertNotIn("private-key", str(caught.exception))

    def test_normalization_rejects_partial_duplicate_and_invalid_counts(self):
        metro = pipeline.CONFIG["metros"][0]
        row = {pipeline.GEOGRAPHY: metro["cbsaCode"], "NAME": "Test metro",
               **dict(zip(pipeline.ACS_VARIABLES.values(), ["1500", "400000", "60000", "100", "10"]))}
        observations, report = pipeline.normalize({2025: [row]}, [metro], [2025])
        self.assertEqual(observations[0]["affordabilityPressure"], 30)
        self.assertEqual(report["coveragePercent"], 100)
        for rows in [[], [row, row], [{**row, "B25002_003E": "101"}]]:
            with self.assertRaises(ValueError):
                pipeline.normalize({2025: rows}, [metro], [2025])
        with self.assertRaises(ValueError):
            pipeline.normalize({2025: [row]}, [metro], [2025, 2025])

    def test_response_headers_and_duplicate_geographies_are_validated(self):
        metro = pipeline.CONFIG["metros"][0]
        header = ["NAME", *pipeline.ACS_VARIABLES.values(), pipeline.GEOGRAPHY]
        values = ["Test", "1500", "400000", "60000", "100", "10", metro["cbsaCode"]]
        self.assertEqual(len(pipeline.select_rows([header, values], [metro])), 1)
        for response in [[], [header, values, values], [["NAME"], ["Test"]]]:
            with self.assertRaises(ValueError):
                pipeline.select_rows(response, [metro])

    def test_offline_replay_is_exact_and_check_mode_cannot_write_or_fetch(self):
        # The real committed snapshots are the regression fixture, not a generated mock dataset.
        with patch.object(pipeline, "fetch_json", side_effect=AssertionError("Network in offline mode")), \
             patch.object(pipeline, "publish_json", side_effect=AssertionError("Write in check mode")):
            pipeline.run(offline=True, check=True)

    def test_check_mode_detects_tampering(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "data/processed").mkdir(parents=True)
            (root / "data/raw/acs").mkdir(parents=True)
            config = {"years": [2025], "metros": pipeline.CONFIG["metros"][:1]}
            (root / "data/pipeline-config.json").write_text(json.dumps(config))
            rows = json.loads((pipeline.ROOT / "data/raw/acs/acs_metro_snapshot_2025.json").read_text())[:1]
            (root / "data/raw/acs/acs_metro_snapshot_2025.json").write_text(json.dumps(rows))
            pipeline.run(offline=True, check=False, root=root)
            file = root / "data/processed/housing_dashboard_sample.json"
            dataset = json.loads(file.read_text())
            dataset["observations"][0]["medianIncome"] += 100
            file.write_text(json.dumps(dataset))
            with self.assertRaises(ValueError):
                pipeline.run(offline=True, check=True, root=root)


if __name__ == "__main__":
    unittest.main()
