import json
import os
import sys
import unittest
from datetime import datetime
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from pywebpush import WebPushException
from sqlalchemy import create_engine, event
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import sessionmaker

import notification_worker as worker
from database import Base
from models import PushSubscription, User, UserPlant, UserSettings

PHOTO = "data:image/jpeg;base64," + "A" * 200_000


@patch.dict(os.environ, {"VAPID_PRIVATE_KEY": "clave", "EMAIL_REMINDERS_ENABLED": "false"})
class ReminderTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine)
        self.make = sessionmaker(bind=self.engine)
        self.addCleanup(self.engine.dispose)

    def add_user(self, email, plants, subscribed=True):
        db = self.make()
        user = User(name="Ana", email=email, password_hash="x", email_verified=True)
        db.add(user)
        db.commit()
        db.add(UserSettings(user_id=user.id, reminder_hour=0, push_notifications=True, email_notifications=False))
        if subscribed:
            db.add(PushSubscription(user_id=user.id, endpoint=f"https://push/{email}", p256dh="p", auth="a"))
        db.add_all([UserPlant(user_id=user.id, data=json.dumps(plant)) for plant in plants])
        db.commit()
        db.close()

    def run_worker(self):
        statements = []
        event.listen(self.engine, "before_cursor_execute", lambda c, cur, sql, *rest: statements.append(sql))
        with patch.object(worker, "SessionLocal", self.make), patch.object(worker, "send_push") as push:
            result = worker.run_once()
        return result, [call.args[2] for call in push.call_args_list], statements

    def test_sends_only_what_is_due_and_only_once(self):
        self.add_user("a@example.com", [
            {"nickname": "Poto", "nextWater": "2020-01-01", "nextFeed": "2999-01-01", "gallery": [PHOTO]},
            {"nombreComun": "Ficus", "nextFeed": "2020-01-01", "collectionStatus": "active"},
            {"nickname": "Futura", "nextWater": "2999-01-01", "nextFeed": None},
            {"nickname": "Deseo", "nextWater": "2020-01-01", "collectionStatus": "wishlist"},
            {"nickname": "Vacía", "nextWater": "", "collectionStatus": None},
        ])
        result, messages, statements = self.run_worker()
        self.assertEqual(messages, ["Revisa el riego de Poto", "Es momento de abonar Ficus"])
        self.assertEqual(result, {"sent": 2, "failed": 0})
        self.assertFalse([sql for sql in statements if "user_plants.data AS" in sql], "no debe leer la ficha completa")
        self.assertEqual(self.run_worker()[1], [])

    def test_ignores_users_without_a_way_to_be_notified(self):
        self.add_user("b@example.com", [{"nextWater": "2020-01-01"}], subscribed=False)
        result, messages, statements = self.run_worker()
        self.assertEqual((result["sent"], messages), (0, []))
        self.assertFalse([sql for sql in statements if "user_plants" in sql])

    def test_damaged_data_does_not_stop_the_others(self):
        self.add_user("c@example.com", [])
        db = self.make()
        db.add(UserPlant(user_id=1, data="{roto"))
        db.commit()
        db.close()
        self.add_user("d@example.com", [{"nickname": "Aloe", "nextWater": "2020-01-01"}])
        with self.assertLogs("plantlive.notifications", "ERROR"):
            result, messages, _ = self.run_worker()
        self.assertEqual((result["failed"], messages), (1, ["Revisa el riego de Aloe"]))

    def push_failing_with(self, status, action):
        """Un dispositivo falla con ese código y el otro funciona."""
        calls = []

        def push(subscription, title, body):
            calls.append(subscription.endpoint)
            if subscription.endpoint.endswith("/roto"):
                raise WebPushException("fallo", response=SimpleNamespace(status_code=status, text=""))

        with patch.object(worker, "SessionLocal", self.make), patch.object(worker, "send_push", push):
            result = action()
        db = self.make()
        left = [row.endpoint for row in db.query(PushSubscription).order_by(PushSubscription.id)]
        db.close()
        return result, calls, left

    def add_broken_device(self, plants):
        self.add_user("e@example.com", plants)
        db = self.make()
        db.add(PushSubscription(user_id=1, endpoint="https://push/roto", p256dh="p", auth="a"))
        db.commit()
        db.close()

    def test_forgets_devices_that_no_longer_exist(self):
        self.add_broken_device([{"nextWater": "2020-01-01", "nextFeed": "2020-01-01"}])
        result, calls, left = self.push_failing_with(410, worker.run_once)
        self.assertEqual(result, {"sent": 2, "failed": 0})
        self.assertEqual(calls.count("https://push/roto"), 1)
        self.assertEqual(left, ["https://push/e@example.com"])

    def test_keeps_devices_after_a_temporary_failure(self):
        self.add_broken_device([{"nextWater": "2020-01-01"}])
        with self.assertLogs("plantlive.notifications", "ERROR"):
            result, _, left = self.push_failing_with(503, worker.run_once)
        self.assertEqual((result, len(left)), ({"sent": 1, "failed": 1}, 2))

    def test_the_test_notification_also_forgets_them(self):
        self.add_broken_device([])
        result, _, left = self.push_failing_with(404, lambda: worker.send_test_push(1))
        self.assertEqual(result, {"sent": 1, "failed": 0, "subscriptions": 1})
        self.assertEqual(left, ["https://push/e@example.com"])

    def test_uses_postgres_json_in_production(self):
        class FakeSession:
            def get_bind(self):
                return type("Bind", (), {"dialect": postgresql.dialect()})

        sql = str(worker.plant_field(FakeSession(), "nextWater").compile(dialect=postgresql.dialect()))
        self.assertIn("CAST(user_plants.data AS JSON) ->>", sql)


if __name__ == "__main__":
    unittest.main()
