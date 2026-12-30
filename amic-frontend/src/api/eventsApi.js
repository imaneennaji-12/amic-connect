import axiosClient from "./axiosClient";
import { createActivityFormData } from "../utils/coverImage";

export async function createEvent(eventData, imageFile) {
  const response = await axiosClient.post(
    "/api/events/",
    createActivityFormData(eventData, imageFile),
  );
  return response.data;
}

export async function listEvents({ status, search } = {}) {
  const response = await axiosClient.get("/api/events/", {
    params: { status, search },
  });
  return response.data;
}

export async function getEvent(eventId) {
  const response = await axiosClient.get(`/api/events/${eventId}`);
  return response.data;
}
export function getFullImageUrl(path) {
  if (!path) return null;
  if (path.startsWith("http")) return path; // déjà une URL absolue
  return `${axiosClient.defaults.baseURL}${path}`;
}

export async function updateEventStatus(eventId, newStatus) {
  const response = await axiosClient.patch(`/api/events/${eventId}/status`, {
    status: newStatus,
  });
  return response.data;
}

export async function uploadEventImage(eventId, file) {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axiosClient.post(
    `/api/events/${eventId}/image`,
    formData,
  );
  return response.data;
}

// Télécharge la fiche PDF (endpoint protégé par JWT, donc on ne peut pas
// utiliser un simple <a href="..."> : il faut passer par axios pour que
// le token soit envoyé, puis déclencher le téléchargement nous-mêmes.
export async function downloadEventFiche(eventId, eventTitle = "evenement") {
  const response = await axiosClient.get(`/api/events/${eventId}/fiche.pdf`, {
    responseType: "blob",
  });

  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `fiche-${eventTitle}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
export async function getPublicEvent(token) {
  const response = await axiosClient.get(`/api/events/public/token/${token}`);
  return response.data;
}
export async function deleteEvent(eventId) {
  await axiosClient.delete(`/api/events/${eventId}`);
}

export async function updateEvent(eventId, eventData) {
  const response = await axiosClient.put(`/api/events/${eventId}`, eventData);
  return response.data;
}
export async function downloadEventParticipantsExcel(
  eventId,
  eventTitle = "evenement",
) {
  const response = await axiosClient.get(
    `/api/registrations/event/${eventId}/export.xlsx`,
    {
      responseType: "blob",
    },
  );

  const url = window.URL.createObjectURL(new Blob([response.data]));

  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", `participants-${eventTitle}.xlsx`);

  document.body.appendChild(link);
  link.click();
  link.remove();

  window.URL.revokeObjectURL(url);
}
