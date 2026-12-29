import asyncio

from app.services.notification_service import NotificationManager


class FakeWebSocket:
    def __init__(self):
        self.accept_calls = 0
        self.messages = []

    async def accept(self):
        self.accept_calls += 1

    async def send_text(self, value):
        self.messages.append(value)


def test_connecting_the_same_socket_twice_keeps_one_connection():
    manager = NotificationManager()
    websocket = FakeWebSocket()

    async def connect_twice():
        await manager.connect(websocket)
        await manager.connect(websocket)

    asyncio.run(connect_twice())

    assert manager.active_connections == [websocket]
    assert websocket.accept_calls == 1


def test_broadcast_sends_once_to_each_active_socket():
    manager = NotificationManager()
    websocket = FakeWebSocket()

    async def broadcast_once():
        await manager.connect(websocket)
        await manager.broadcast({"type": "new_registration", "registration_id": 42})

    asyncio.run(broadcast_once())

    assert len(websocket.messages) == 1
