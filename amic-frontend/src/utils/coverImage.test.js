import { createActivityFormData, validateCoverImage } from "./coverImage";
import { expect, test } from "vitest";

test("requires a cover image on creation", () => {
  expect(validateCoverImage(undefined)).toBe("Ajoute une image de couverture.");
  expect(validateCoverImage(undefined, false)).toBe("");
});

test("accepts supported image types up to five megabytes", () => {
  expect(
    validateCoverImage(new File(["image"], "cover.webp", { type: "image/webp" })),
  ).toBe("");
});

test("rejects unsupported and oversized files", () => {
  expect(
    validateCoverImage(new File(["image"], "cover.gif", { type: "image/gif" })),
  ).toContain("JPG, PNG ou WEBP");

  const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.png", {
    type: "image/png",
  });
  expect(validateCoverImage(oversized)).toContain("5 Mo");
});

test("sends activity data and the cover in one multipart request body", () => {
  const image = new File(["cover"], "cover.png", { type: "image/png" });
  const formData = createActivityFormData({ title: "Test" }, image);

  expect(JSON.parse(formData.get("payload"))).toEqual({ title: "Test" });
  expect(formData.get("file")).toBe(image);
});
