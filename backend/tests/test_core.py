import unittest
import sys
import os
import time
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from auth import hash_password, verify_password
from hybrid_ai_service import _plant_id_analysis, advanced_ai_configured
from main import extract_diagnosed_plant, owned_photo_urls, valid_new_password, valid_registration_email


class SecurityTests(unittest.TestCase):
    def test_password_hash_is_salted_and_verifiable(self):
        first = hash_password("Segura12345")
        second = hash_password("Segura12345")
        self.assertNotEqual(first, second)
        self.assertTrue(verify_password("Segura12345", first))
        self.assertFalse(verify_password("incorrecta", first))

    def test_public_password_policy(self):
        self.assertTrue(valid_new_password("Segura12345"))
        self.assertTrue(valid_new_password("solo-minusculas"))
        self.assertFalse(valid_new_password("Corta1"))


class RegistrationTests(unittest.TestCase):
    def test_accepts_common_spanish_domains(self):
        for email in ("ana@gmail.com", "ana@yahoo.es", "ana@hotmail.es", "ana@correo.ugr.es", "ana@proton.me"):
            self.assertTrue(valid_registration_email(email), email)

    def test_rejects_malformed_addresses(self):
        for email in ("ana", "ana@", "ana@gmail", "ana@gmail..com", "a na@gmail.com", "@gmail.com"):
            self.assertFalse(valid_registration_email(email), email)


class PhotoCleanupTests(unittest.TestCase):
    def test_only_owned_uploads_are_collected(self):
        own = "https://x.supabase.co/storage/v1/object/public/plant-photos/1/a.jpg"
        data = {"imagen": "https://inaturalist.org/photo.jpg", "gallery": [own], "treatments": [{"evolution": [{"url": own}]}]}
        self.assertEqual(set(owned_photo_urls(data)), {own})


class DiagnosisParsingTests(unittest.TestCase):
    def test_extracts_common_and_scientific_name(self):
        response = "IDENTIFICACIÓN: Poto (Epipremnum aureum). Confianza: alta.\nLO QUE VEO: Hojas sanas."
        plant = extract_diagnosed_plant(response)
        self.assertEqual(plant["nombreComun"], "Poto")
        self.assertEqual(plant["nombreCientifico"], "Epipremnum aureum")

    def test_extracts_labelled_multiline_format(self):
        response = "IDENTIFICACIÓN\nNombre común: Costilla de Adán\nNombre científico: Monstera deliciosa\nLO QUE VEO: Sin daños."
        plant = extract_diagnosed_plant(response)
        self.assertEqual(plant["displayName"], "Costilla de Adán (Monstera deliciosa)")


class AdvancedDiagnosisTests(unittest.TestCase):
    @patch.dict(os.environ, {"GEMINI_API_KEY": "gemini", "PLANT_ID_API_KEY": ""}, clear=False)
    def test_gemini_diagnosis_does_not_require_plant_id(self):
        self.assertTrue(advanced_ai_configured())

    @patch.dict(os.environ, {"PLANT_ID_API_KEY": "plant-id", "PLANT_ID_TIMEOUT_SECONDS": "3"}, clear=False)
    def test_plant_id_requests_run_concurrently(self):
        def fake_post(url, payload, headers, timeout):
            time.sleep(0.08)
            return {"endpoint": url, "timeout": timeout}

        started = time.monotonic()
        with patch("hybrid_ai_service._post_json", side_effect=fake_post):
            result = _plant_id_analysis(["image"])

        self.assertLess(time.monotonic() - started, 0.14)
        self.assertIn("identification", result)
        self.assertIn("health", result)


if __name__ == "__main__":
    unittest.main()
