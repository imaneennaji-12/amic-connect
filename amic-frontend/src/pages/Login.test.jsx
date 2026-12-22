import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import Login from "./Login";
import { login } from "../api/authApi";
import { useAuth } from "../context/AuthContext";

vi.mock("../api/authApi", () => ({
  login: vi.fn(),
}));

vi.mock("../context/AuthContext", () => ({
  useAuth: vi.fn(),
}));

vi.mock("../assets/amic-logo.png", () => ({
  default: "amic-logo.png",
}));

vi.mock("../assets/Amic event bg.jpg", () => ({
  default: "amic-event-bg.jpg",
}));

const mockNavigate = vi.fn();
const mockSetAuth = vi.fn();

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal();

  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe("Login", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    useAuth.mockReturnValue({
      setAuth: mockSetAuth,
    });
  });

  const renderLogin = () =>
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>,
    );

  it("affiche correctement le formulaire", () => {
    renderLogin();

    expect(
      screen.getByRole("heading", {
        name: "Espace Administration",
      }),
    ).toBeInTheDocument();

    expect(screen.getByLabelText(/adresse email/i)).toBeInTheDocument();

    expect(
      screen.getByLabelText("Mot de passe :", {
        selector: "input",
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: /se connecter/i,
      }),
    ).toBeInTheDocument();
  });

  it("affiche une erreur si les champs sont vides", () => {
    renderLogin();

    const submitButton = screen.getByRole("button", {
      name: /se connecter/i,
    });

    const form = submitButton.closest("form");

    fireEvent.submit(form);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Veuillez renseigner votre email et votre mot de passe.",
    );

    expect(login).not.toHaveBeenCalled();
  });

  it("permet d'afficher et de masquer le mot de passe", () => {
    renderLogin();

    const passwordInput = screen.getByLabelText("Mot de passe :", {
      selector: "input",
    });

    expect(passwordInput).toHaveAttribute("type", "password");

    fireEvent.click(
      screen.getByRole("button", {
        name: /afficher le mot de passe/i,
      }),
    );

    expect(passwordInput).toHaveAttribute("type", "text");

    fireEvent.click(
      screen.getByRole("button", {
        name: /masquer le mot de passe/i,
      }),
    );

    expect(passwordInput).toHaveAttribute("type", "password");
  });

  it("connecte l'administrateur et redirige vers le dashboard", async () => {
    const admin = {
      id: 1,
      email: "admin@amic.org.ma",
    };

    login.mockResolvedValue(admin);

    renderLogin();

    fireEvent.change(screen.getByLabelText(/adresse email/i), {
      target: {
        value: " admin@amic.org.ma ",
      },
    });

    fireEvent.change(
      screen.getByLabelText("Mot de passe :", {
        selector: "input",
      }),
      {
        target: {
          value: "password123",
        },
      },
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /se connecter/i,
      }),
    );

    await waitFor(() => {
      expect(login).toHaveBeenCalledWith("admin@amic.org.ma", "password123");

      expect(mockSetAuth).toHaveBeenCalledWith(admin);

      expect(mockNavigate).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("affiche un message si les identifiants sont incorrects", async () => {
    login.mockRejectedValue({
      response: {
        status: 401,
      },
    });

    renderLogin();

    fireEvent.change(screen.getByLabelText(/adresse email/i), {
      target: {
        value: "admin@amic.org.ma",
      },
    });

    fireEvent.change(
      screen.getByLabelText("Mot de passe :", {
        selector: "input",
      }),
      {
        target: {
          value: "incorrect",
        },
      },
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /se connecter/i,
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Email ou mot de passe incorrect.",
    );

    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("affiche un message en cas d'erreur serveur", async () => {
    login.mockRejectedValue({
      response: { status: 500 },
    });

    renderLogin();

    fireEvent.change(screen.getByLabelText(/adresse email/i), {
      target: { value: "admin@amic.org.ma" },
    });

    fireEvent.change(
      screen.getByLabelText("Mot de passe :", {
        selector: "input",
      }),
      {
        target: { value: "password123" },
      },
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /se connecter/i,
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Impossible de se connecter. Réessayez.",
    );

    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockSetAuth).not.toHaveBeenCalled();
  });

  it("désactive le formulaire pendant la connexion", async () => {
    let resolveLogin;

    login.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLogin = resolve;
        }),
    );

    renderLogin();

    fireEvent.change(screen.getByLabelText(/adresse email/i), {
      target: { value: "admin@amic.org.ma" },
    });

    fireEvent.change(
      screen.getByLabelText("Mot de passe :", {
        selector: "input",
      }),
      {
        target: { value: "password123" },
      },
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: /se connecter/i,
      }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", {
          name: /connexion en cours/i,
        }),
      ).toBeDisabled();
    });

    expect(screen.getByLabelText(/adresse email/i)).toBeDisabled();

    expect(
      screen.getByLabelText("Mot de passe :", {
        selector: "input",
      }),
    ).toBeDisabled();

    expect(login).toHaveBeenCalledTimes(1);

    resolveLogin({
      id: 1,
      email: "admin@amic.org.ma",
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith("/dashboard");
    });
  });

  it("refuse une adresse email composée uniquement d'espaces", () => {
    renderLogin();

    fireEvent.change(screen.getByLabelText(/adresse email/i), {
      target: { value: "   " },
    });

    fireEvent.change(
      screen.getByLabelText("Mot de passe :", {
        selector: "input",
      }),
      {
        target: { value: "password123" },
      },
    );

    const form = screen
      .getByRole("button", { name: /se connecter/i })
      .closest("form");

    fireEvent.submit(form);

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Veuillez renseigner votre email et votre mot de passe.",
    );

    expect(login).not.toHaveBeenCalled();
  });
});
