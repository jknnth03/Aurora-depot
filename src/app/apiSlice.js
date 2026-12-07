import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export const apiSlice = createApi({
  reducerPath: "api",
  tagTypes: [
    "Area",
    "AreaChecklist",
    "AreaChecklistScore",
    "AreaChecklistWeeklyRecord",
    "Checklist",
    "ChecklistType",
    "Guideline",
    "LateGraceDaySetting",
    "Location",
    "MyChecklist",
    "MyChecklistScore",
    "MyChecklistWeeklyRecord",
    "OneCharging",
    "OneUser",
    "Permissions",
    "Role",
    "ScoreGrading",
    "Unit",
    "Users",
  ],
  keepUnusedDataFor: 0,
  refetchOnMountOrArgChange: true,
  baseQuery: fetchBaseQuery({
    baseUrl: import.meta.env.VITE_API_URL,
    prepareHeaders: (headers, { getState }) => {
      const token = getState().auth.token;
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      headers.set("api-key", import.meta.env.VITE_API_KEY);
      return headers;
    },
  }),
  endpoints: () => ({}),
});
