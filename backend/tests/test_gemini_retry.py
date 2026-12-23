import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from hybrid_ai_service import ExternalApiError, _gemini_generate, _post_json


@patch.dict(os.environ, {"GEMINI_API_KEY": "secreta", "GEMINI_MODEL": "principal", "GEMINI_FALLBACK_MODEL": "reserva, otra"})
@patch("hybrid_ai_service.time.sleep")
class GeminiRetryTests(unittest.TestCase):
    def call(self, outcomes):
        with patch("hybrid_ai_service._post_json", side_effect=outcomes) as post:
            try:
                return _gemini_generate({}, 90), post
            except ExternalApiError as error:
                return error, post

    def models(self, post):
        return [call.args[0].split("/models/")[1].split(":")[0] for call in post.call_args_list]

    def test_tries_every_model_and_starts_again(self, _sleep):
        result, post = self.call([ExternalApiError("saturado", 503)] * 4 + [{"ok": 1}])
        self.assertEqual(result, {"ok": 1})
        self.assertEqual(self.models(post), ["principal", "reserva", "otra", "principal", "reserva"])
        self.assertNotIn("secreta", post.call_args.args[0])
        self.assertLessEqual(post.call_args_list[0].args[3], 30)

    def test_does_not_repeat_an_invalid_request(self, _sleep):
        result, post = self.call([ExternalApiError("clave incorrecta", 403)])
        self.assertEqual((result.status, post.call_count), (403, 1))

    def test_skips_a_retired_model(self, _sleep):
        result, post = self.call([ExternalApiError("saturado", 503), ExternalApiError("retirado", 404), ExternalApiError("saturado", 503), {"ok": 1}])
        self.assertEqual(result, {"ok": 1})
        self.assertEqual(self.models(post), ["principal", "reserva", "otra", "principal"])

    def test_skips_an_incompatible_reserve(self, _sleep):
        result, post = self.call([ExternalApiError("saturado", 503), ExternalApiError("incompatible", 400), {"ok": 1}])
        self.assertEqual(result, {"ok": 1})
        self.assertEqual(self.models(post), ["principal", "reserva", "otra"])

    def test_gives_up_after_three_rounds(self, _sleep):
        result, post = self.call([ExternalApiError("saturado", 503)] * 9)
        self.assertEqual((result.status, post.call_count), (503, 9))

    def test_a_silent_model_counts_as_unavailable(self, _sleep):
        with patch("hybrid_ai_service.urllib.request.urlopen", side_effect=TimeoutError):
            with self.assertRaises(ExternalApiError) as caught:
                _post_json("https://example.test", {}, {})
        self.assertEqual(caught.exception.status, 0)


if __name__ == "__main__":
    unittest.main()
