import base64
import io
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from hybrid_ai_service import ExternalApiError, _plantnet_context, diagnosticar_avanzado

ANSWER = {"results": [{"score": 0.91234, "species": {
    "scientificNameWithoutAuthor": "Epipremnum aureum", "commonNames": ["Poto"],
}}]}
GEMINI = {"candidates": [{"content": {"parts": [{"text": "IDENTIFICACIÓN: Poto"}]}}]}


def photo(kind="JPEG"):
    output = io.BytesIO()
    Image.new("RGB", (8, 8), "green").save(output, kind)
    return base64.b64encode(output.getvalue()).decode()


@patch.dict(os.environ, {"PLANTNET_API_KEY": "secreta", "GEMINI_API_KEY": "g", "PLANT_ID_API_KEY": ""})
class PlantNetTests(unittest.TestCase):
    def test_sends_every_photo_and_reads_the_candidates(self):
        with patch("hybrid_ai_service._post", return_value=ANSWER) as post:
            result = _plantnet_context([photo(), photo("PNG"), photo("WEBP")])
        url, body, headers, _ = post.call_args.args
        self.assertIn("lang=es", url)
        self.assertEqual(body.count(b'name="images"'), 3)
        self.assertNotIn(b"WEBP", body)
        self.assertIn("multipart/form-data; boundary=", headers["Content-Type"])
        self.assertEqual(result["species_candidates"], [
            {"name": "Epipremnum aureum", "common_names": ["Poto"], "probability": 0.912},
        ])

    def test_the_candidates_reach_gemini(self):
        with patch("hybrid_ai_service._post", return_value=ANSWER), \
                patch("hybrid_ai_service._gemini_generate", return_value=GEMINI) as gemini:
            diagnosticar_avanzado([photo()], None, None)
        self.assertIn("Epipremnum aureum", str(gemini.call_args.args[0]))

    def test_a_failure_never_blocks_nor_logs_the_key(self):
        for status in (0, 401, 429, 500):
            with self.subTest(status=status), \
                    patch("hybrid_ai_service._post", side_effect=ExternalApiError("fallo", status)), \
                    patch("hybrid_ai_service._gemini_generate", return_value=GEMINI), \
                    self.assertLogs("plantlive", "WARNING") as logs:
                self.assertEqual(diagnosticar_avanzado([photo()], None, None), "IDENTIFICACIÓN: Poto")
                self.assertNotIn("secreta", " ".join(logs.output))

    def test_reports_when_there_is_no_plant(self):
        with patch("hybrid_ai_service._post", side_effect=ExternalApiError("no", 404)):
            self.assertEqual(_plantnet_context([photo()])["species_candidates"], [])

    def test_is_skipped_without_a_key(self):
        with patch.dict(os.environ, {"PLANTNET_API_KEY": ""}), patch("hybrid_ai_service._post") as post:
            self.assertIsNone(_plantnet_context([photo()]))
        post.assert_not_called()


if __name__ == "__main__":
    unittest.main()
