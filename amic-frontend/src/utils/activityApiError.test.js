import { describe, expect, it } from "vitest";
import { getActivityApiErrorMessage } from "./activityApiError";

describe("getActivityApiErrorMessage", () => {
  it("shows string and validation-list details from the API", () => {
    expect(
      getActivityApiErrorMessage(
        { response: { data: { detail: "Image invalide." } } },
        "Échec.",
      ),
    ).toBe("Image invalide.");

    expect(
      getActivityApiErrorMessage(
        {
          response: {
            data: { detail: ["Date invalide.", { msg: "Titre requis." }] },
          },
        },
        "Échec.",
      ),
    ).toBe("Date invalide.\nTitre requis.");
  });

  it("distinguishes network errors from HTTP errors", () => {
    expect(getActivityApiErrorMessage(new Error("Network Error"), "Échec.")).toContain(
      "Impossible de joindre le serveur",
    );
    expect(
      getActivityApiErrorMessage(
        { response: { status: 500, data: {} } },
        "Échec.",
      ),
    ).toBe("La requête a échoué (HTTP 500). Échec.");
  });
});
