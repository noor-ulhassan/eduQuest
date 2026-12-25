import api from "@/features/auth/authApi";

// The api instance unwraps axios, so calls resolve to { success, data, message };
// each function here returns just the data.
const dataOf = (request) => request.then((body) => body.data);

export const fetchOverview = () => dataOf(api.get("/gamification/overview"));
export const fetchDivision = () => dataOf(api.get("/gamification/division"));
export const fetchAchievements = () => dataOf(api.get("/gamification/achievements"));
export const fetchActivity = (days) => dataOf(api.get("/gamification/activity", { params: { days } }));
export const fetchHistory = (before) => dataOf(api.get("/gamification/history", { params: { before } }));

export const dismissWeekResult = () => dataOf(api.post("/gamification/division/seen"));
export const buyItem = (itemId) => dataOf(api.post(`/gamification/shop/${itemId}`));
export const saveSettings = (settings) => dataOf(api.patch("/gamification/settings", settings));

export const claimQuest = (questId) => dataOf(api.post("/quests/claim", { questId }));
export const openChest = (period) => dataOf(api.post("/quests/chest", { period }));
export const swapQuest = (questId) => dataOf(api.post("/quests/swap", { questId }));
