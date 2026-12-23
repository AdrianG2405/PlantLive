import base64
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from starlette.requests import Request

import main
from database import Base
from models import ApiUsage, DiagnosisHistory

PHOTO = "data:image/jpeg;base64," + base64.b64encode(b"\xff\xd8\xff\xe0" + b"0" * 64).decode()
ANSWER = "IDENTIFICACIÓN: Poto (Epipremnum aureum). Confianza: alta.\nLO QUE VEO: Hojas sanas."


def visitor(address="1.1.1.1", forwarded="9.9.9.9"):
    return Request({"type": "http", "client": ("10.0.0.1", 1), "headers": [
        (b"cf-connecting-ip", address.encode()), (b"x-forwarded-for", forwarded.encode()),
    ]})


@patch.dict(os.environ, {"GEMINI_API_KEY": "test", "GUEST_DAILY_LIMIT": "5", "GUEST_LIMIT_PER_VISITOR": "2"})
class GuestDiagnosisTests(unittest.TestCase):
    def setUp(self):
        engine = create_engine("sqlite://")
        Base.metadata.create_all(engine)
        self.db = sessionmaker(bind=engine)()
        self.addCleanup(engine.dispose)
        self.addCleanup(self.db.close)
        main.rate_buckets.clear()

    def ask(self, request=None, **values):
        datos = {"imagenes": [PHOTO], "aceptaAnalisis": True, **values}
        with patch("main.diagnosticar_avanzado", return_value=ANSWER):
            return main.diagnosticar_invitado(datos, request or visitor(), self.db)

    def assert_rejected(self, status, **kwargs):
        with self.assertRaises(HTTPException) as caught:
            self.ask(**kwargs)
        self.assertEqual(caught.exception.status_code, status)

    def test_answers_without_storing_the_result(self):
        self.assertEqual(self.ask()["identifiedPlant"]["nombreComun"], "Poto")
        self.assertEqual(self.db.query(DiagnosisHistory).count(), 0)
        self.assertEqual(self.db.query(ApiUsage).count(), 1)

    def test_requires_consent_and_a_real_photo(self):
        self.assert_rejected(403, aceptaAnalisis=False)
        self.assert_rejected(400, imagenes=[])
        self.assert_rejected(400, imagenes=[123])
        self.assert_rejected(400, imagenes=["no es base64"])
        self.assert_rejected(400, imagenes=[base64.b64encode(b"<script>").decode()])
        self.assertEqual(self.db.query(ApiUsage).count(), 0)

    def test_visitor_limit_ignores_a_forged_address(self):
        self.ask(visitor(forwarded="a"))
        self.ask(visitor(forwarded="b"))
        self.assert_rejected(429, request=visitor(forwarded="c"))

    def test_daily_limit_and_switch_off(self):
        for index in range(5):
            self.ask(visitor(f"2.2.2.{index}"))
        self.assert_rejected(429, request=visitor("3.3.3.3"))
        with patch.dict(os.environ, {"GUEST_DAILY_LIMIT": "0"}):
            self.assert_rejected(401, request=visitor("4.4.4.4"))

    def test_provider_failure_does_not_spend_the_visitor_attempts(self):
        for _ in range(3):
            with patch("main.diagnosticar_avanzado", side_effect=RuntimeError("caído")):
                with self.assertRaises(HTTPException) as caught:
                    main.diagnosticar_invitado({"imagenes": [PHOTO], "aceptaAnalisis": True}, visitor(), self.db)
            self.assertEqual(caught.exception.status_code, 502)
        self.assertTrue(self.ask()["respuesta"])


if __name__ == "__main__":
    unittest.main()
