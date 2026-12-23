"""Envía recordatorios respetando hora local y evitando duplicados."""
import html
import json
import logging
import os
import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage
from zoneinfo import ZoneInfo

from pywebpush import WebPushException, webpush
from sqlalchemy import Text, cast, func, or_
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.exc import SQLAlchemyError

from database import SessionLocal
from email_service import send_email as send_resend_email
from models import CustomTask, NotificationDelivery, PushSubscription, User, UserPlant, UserSettings

logger = logging.getLogger("plantlive.notifications")


def send_push(subscription: PushSubscription, title: str, body: str) -> None:
    webpush(
        subscription_info={
            "endpoint": subscription.endpoint,
            "keys": {"p256dh": subscription.p256dh, "auth": subscription.auth},
        },
        data=json.dumps({"title": title, "body": body, "url": "/calendario"}),
        vapid_private_key=os.environ["VAPID_PRIVATE_KEY"],
        vapid_claims={"sub": os.getenv("VAPID_SUBJECT", "mailto:admin@plantlive.es")},
    )


def drop_if_gone(db, subscription: PushSubscription, error: Exception) -> bool:
    """Olvida el dispositivo si su servicio de avisos responde que ya no existe."""
    response = error.response if isinstance(error, WebPushException) else None
    if response is None or response.status_code not in (404, 410):
        return False
    logger.info("Se retira la suscripción %s: el dispositivo ya no acepta avisos", subscription.id)
    db.delete(subscription)
    db.flush()
    return True


def send_email(user: User, title: str, body: str) -> bool:
    if os.getenv("RESEND_API_KEY"):
        return send_resend_email(user.email, title, f"<h2>{html.escape(title)}</h2><p>{html.escape(body)}</p>")
    if not os.getenv("SMTP_HOST"):
        return False
    message = EmailMessage()
    message["Subject"], message["From"], message["To"] = title, os.environ["SMTP_FROM"], user.email
    message.set_content(body)
    with smtplib.SMTP(os.environ["SMTP_HOST"], int(os.getenv("SMTP_PORT", "587"))) as client:
        client.starttls()
        client.login(os.environ["SMTP_USER"], os.environ["SMTP_PASSWORD"])
        client.send_message(message)
    return True


def send_test_push(user_id: int) -> dict[str, int]:
    db, sent, failed, gone = SessionLocal(), 0, 0, 0
    try:
        subscriptions = db.query(PushSubscription).filter(PushSubscription.user_id == user_id).all()
        for subscription in subscriptions:
            try:
                send_push(
                    subscription,
                    "PlantLive · Notificación de prueba",
                    "Los avisos están conectados correctamente.",
                )
                sent += 1
            except Exception as error:
                if drop_if_gone(db, subscription, error):
                    gone += 1
                    continue
                failed += 1
                logger.exception("Falló la prueba push de la suscripción %s", subscription.id)
        db.commit()
        return {"sent": sent, "failed": failed, "subscriptions": len(subscriptions) - gone}
    finally:
        db.close()


def plant_field(db, name: str):
    """Extrae un dato de la ficha dentro de la base de datos, sin descargarla entera."""
    if db.get_bind().dialect.name == "sqlite":
        return func.json_extract(UserPlant.data, f"$.{name}")
    return cast(UserPlant.data, JSON)[name].astext


def due_plant_reminders(db, user_id: int, today: str) -> list[tuple[str, str]]:
    # Este proceso se repite cada pocos minutos: las fichas pueden llevar fotos incrustadas
    # y leerlas completas agotó la transferencia mensual de la base de datos.
    water, feed = plant_field(db, "nextWater"), plant_field(db, "nextFeed")
    status = func.coalesce(plant_field(db, "collectionStatus"), "")
    rows = db.query(
        UserPlant.id, water, feed, plant_field(db, "nickname"), plant_field(db, "nombreComun"),
    ).filter(
        UserPlant.user_id == user_id,
        status.in_(["", "active"]),
        or_(cast(water, Text).between("1", today), cast(feed, Text).between("1", today)),
    ).order_by(UserPlant.id).all()
    reminders = []
    for plant_id, next_water, next_feed, nickname, common_name in rows:
        name = nickname or common_name or "Tu planta"
        if next_water and next_water <= today:
            reminders.append((f"water:{plant_id}:{next_water}", f"Revisa el riego de {name}"))
        if next_feed and next_feed <= today:
            reminders.append((f"feed:{plant_id}:{next_feed}", f"Es momento de abonar {name}"))
    return reminders


def run_once() -> dict[str, int]:
    db, sent, failed = SessionLocal(), 0, 0
    try:
        now_utc = datetime.now(timezone.utc)
        email_enabled = os.getenv("EMAIL_REMINDERS_ENABLED", "false").lower() == "true"
        push_users = {
            user_id for (user_id,) in db.query(PushSubscription.user_id).distinct()
        } if os.getenv("VAPID_PRIVATE_KEY") else set()
        for settings in db.query(UserSettings).all():
            # Sin un medio para avisar no hace falta consultar nada más.
            if not (settings.push_notifications and settings.user_id in push_users) \
                    and not (settings.email_notifications and email_enabled):
                continue
            try:
                local_now = now_utc.astimezone(ZoneInfo(settings.timezone))
            except Exception:
                local_now = now_utc.astimezone(ZoneInfo("Europe/Madrid"))
            current_minutes = local_now.hour * 60 + local_now.minute
            preferred_minutes = settings.reminder_hour * 60 + (settings.reminder_minute or 0)
            if current_minutes < preferred_minutes:
                continue
            user = db.query(User).filter(User.id == settings.user_id).first()
            if not user:
                continue
            today = local_now.date().isoformat()
            reminders = []
            tasks = db.query(CustomTask).filter(
                CustomTask.user_id == user.id,
                CustomTask.completed.is_(False),
                CustomTask.due_date <= today,
            ).all()
            reminders.extend((f"task:{task.id}", task.title) for task in tasks)
            try:
                reminders.extend(due_plant_reminders(db, user.id, today))
            except SQLAlchemyError:
                db.rollback()
                failed += 1
                logger.exception("No se pudieron leer las plantas del usuario %s", user.id)
                continue
            for reminder_key, reminder in reminders:
                if db.query(NotificationDelivery).filter(
                    NotificationDelivery.user_id == user.id,
                    NotificationDelivery.reminder_key == reminder_key,
                    NotificationDelivery.sent_on == today,
                ).first():
                    continue
                title, delivered_now = "PlantLive · Cuidado pendiente", False
                if settings.push_notifications and os.getenv("VAPID_PRIVATE_KEY"):
                    for subscription in db.query(PushSubscription).filter(PushSubscription.user_id == user.id).all():
                        try:
                            send_push(subscription, title, reminder)
                            sent += 1
                            delivered_now = True
                        except Exception as error:
                            if drop_if_gone(db, subscription, error):
                                continue
                            failed += 1
                            logger.exception("No se pudo enviar el aviso push de la suscripción %s", subscription.id)
                            continue
                if settings.email_notifications and os.getenv("EMAIL_REMINDERS_ENABLED", "false").lower() == "true":
                    try:
                        if send_email(user, title, reminder):
                            sent += 1
                            delivered_now = True
                    except Exception:
                        failed += 1
                        logger.exception("No se pudo enviar el recordatorio por correo al usuario %s", user.id)
                if delivered_now:
                    db.add(NotificationDelivery(user_id=user.id, reminder_key=reminder_key, sent_on=today))
            db.commit()
        return {"sent": sent, "failed": failed}
    finally:
        db.close()


if __name__ == "__main__":
    print(json.dumps(run_once()))
