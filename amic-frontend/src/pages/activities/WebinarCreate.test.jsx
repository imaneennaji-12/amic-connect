import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import WebinarCreate from "./WebinarCreate";
import { createWebinar } from "../../api/webinarsApi";

const mockNavigate = vi.fn();

vi.mock("../../api/webinarsApi", () => ({
  createWebinar: vi.fn(),
  updateWebinar: vi.fn(),
  getWebinar: vi.fn(),
  uploadSpeakerPhoto: vi.fn(),
}));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();

  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({}),
  };
});

describe("WebinarCreate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.alert = vi.fn();
    URL.createObjectURL = vi.fn(() => "blob:test-cover");
    createWebinar.mockResolvedValue({ id: 42, speakers: [] });
  });

  it("envoie les données principales et crée le webinaire en brouillon", async () => {
    const { container } = render(<WebinarCreate />);

    const cover = new File(["synthetic cover"], "cover.png", { type: "image/png" });
    fireEvent.change(document.getElementById("webinar-image-input"), {
      target: { files: [cover] },
    });

    fireEvent.change(
      screen.getByPlaceholderText(
        "Ex. Investissement responsable et performance extra-financière",
      ),
      { target: { value: "TEST — Webinaire découverte plateforme AMIC" } },
    );

    const dateInputs = container.querySelectorAll('input[type="date"]');
    fireEvent.change(dateInputs[0], { target: { value: "2027-02-25" } });

    const timeInputs = container.querySelectorAll('input[type="time"]');
    fireEvent.change(timeInputs[0], { target: { value: "15:00" } });

    fireEvent.click(
      screen.getByRole("button", { name: /accès au webinaire/i }),
    );

    fireEvent.change(container.querySelector("select"), {
      target: { value: "Google Meet" },
    });
    fireEvent.change(container.querySelector('input[type="url"]'), {
      target: { value: "https://example.org/reunion-test-amic" },
    });

    fireEvent.click(screen.getByRole("button", { name: /récapitulatif/i }));
    fireEvent.click(
      screen.getByRole("button", { name: "Créer le webinaire" }),
    );

    await waitFor(() => {
      expect(createWebinar).toHaveBeenCalledOnce();
    });

    const payload = createWebinar.mock.calls[0][0];
    expect(payload).toMatchObject({
      title: "TEST — Webinaire découverte plateforme AMIC",
      start_datetime: "2027-02-25T15:00:00",
      platform: "Google Meet",
      meeting_url: "https://example.org/reunion-test-amic",
      status: "draft",
    });
    expect(mockNavigate).toHaveBeenCalledWith("/activities");
  });
});
