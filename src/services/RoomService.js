import { httpClient } from "../config/axiosHelper";

export const createRoom = async (roomDetails) => {
  const response = await httpClient.post("/api/v1/rooms", roomDetails.roomId, {
    headers: { "Content-Type": "application/json" },
  });
  return response.data;
};

export const joinRoom = async (roomId) => {
  const response = await httpClient.get(`/api/v1/rooms/${roomId}`);
  return response.data;
};

export const loadMessage = async (roomId, size = 50, page = 0) => {
  const response = await httpClient.get(
    `/api/v1/rooms/${roomId}/messages?size=${size}&page=${page}`
  );
  return response.data;
};
