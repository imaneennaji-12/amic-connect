
from fastapi import WebSocket
from typing import List
import json


class NotificationManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            return
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast(self, notification: dict):
        disconnected = []

        for connection in list(self.active_connections):
            try:
                await connection.send_text(json.dumps(notification))
            except Exception:
                disconnected.append(connection)

        for connection in disconnected:
            self.disconnect(connection)


notification_manager = NotificationManager()
