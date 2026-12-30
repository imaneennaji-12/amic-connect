import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import Header from "./Header";
import { getDashboard } from "../api/dashboardApi";

vi.mock("../context/AuthContext", () => ({
  useAuth: () => ({
    admin: { first_name: "Test", last_name: "Admin" },
    logout: vi.fn(),
  }),
}));

vi.mock("../api/dashboardApi", () => ({
  getDashboard: vi.fn(),
}));

class MockWebSocket {
  static instances = [];

  constructor(url) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  close() {
    this.onclose?.();
  }
}

function renderHeader() {
  return render(
    <MemoryRouter initialEntries={["/dashboard"]}>
      <Header />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  MockWebSocket.instances = [];
  globalThis.WebSocket = MockWebSocket;
  getDashboard.mockResolvedValue({ stats: { pending_registrations: 2 } });
});

afterEach(() => {
  vi.useRealTimers();
});

test("updates the notification list once when a registration is received twice", async () => {
  renderHeader();
  await waitFor(() => expect(MockWebSocket.instances).toHaveLength(1));
  const socket = MockWebSocket.instances[0];
  expect(socket.url).toBe("ws://localhost:8000/ws/notifications");

  const notification = {
    type: "new_registration",
    registration_id: 42,
    title: "Nouvelle inscription",
    message: "Une inscription de test",
  };
  act(() => {
    socket.onmessage({ data: JSON.stringify(notification) });
    socket.onmessage({ data: JSON.stringify(notification) });
  });

  fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
  expect(await screen.findByText("Une inscription de test")).toBeInTheDocument();
  expect(screen.getByText("3")).toBeInTheDocument();
  expect(screen.getAllByText("Nouvelle inscription")).toHaveLength(1);
});

test("reconnects after the WebSocket closes", () => {
  vi.useFakeTimers();
  renderHeader();
  const firstSocket = MockWebSocket.instances[0];

  act(() => firstSocket.onclose());
  act(() => vi.advanceTimersByTime(999));
  expect(MockWebSocket.instances).toHaveLength(1);

  act(() => vi.advanceTimersByTime(1));
  expect(MockWebSocket.instances).toHaveLength(2);
});
