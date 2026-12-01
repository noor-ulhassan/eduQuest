import api from "../auth/authApi.js";

// The api instance already unwraps axios, so each call resolves to the server
// body { success, data, message }. Callers read `res.success` plus the payload
// fields (discussions, discussion, votes, reply), so flatten them together.
const unwrap = (body) => ({ success: body?.success, message: body?.message, ...(body?.data || {}) });

export const getDiscussions = async (language, problemId) => {
  const params = new URLSearchParams({ language, problemId });
  return unwrap(await api.get(`/discussions?${params}`));
};

export const getUserDiscussions = async (userId) =>
  unwrap(await api.get(`/discussions/user/${userId}`));

export const createDiscussion = async ({ title, content, language, problemId }) =>
  unwrap(await api.post("/discussions", { title, content, language, problemId }));

export const voteDiscussion = async (id) =>
  unwrap(await api.put(`/discussions/${id}/vote`));

export const replyToDiscussion = async (id, text) =>
  unwrap(await api.post(`/discussions/${id}/reply`, { text }));

export const deleteDiscussion = async (id) =>
  unwrap(await api.delete(`/discussions/${id}`));

export const deleteReply = async (discussionId, replyId) =>
  unwrap(await api.delete(`/discussions/${discussionId}/reply/${replyId}`));
