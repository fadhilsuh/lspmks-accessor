"""The delivery boundary. Only mocks exist: nothing leaves this application.

A real provider needs a transactional outbox, idempotency keys, consent controls and
delivery receipts before it replaces these.
"""

from typing import NamedTuple, Protocol

from app.modules.candidates.models import Channel


class Delivery(NamedTuple):
    provider: str
    status: str


class CommunicationProvider(Protocol):
    async def send(self, channel: Channel, recipient: str, message: str) -> Delivery: ...


class MockCommunicationProvider:
    async def send(self, channel: Channel, recipient: str, message: str) -> Delivery:
        name = "MockWhatsAppProvider" if channel == "whatsapp" else "MockEmailProvider"
        return Delivery(provider=name, status="delivered")


provider: CommunicationProvider = MockCommunicationProvider()
