import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import {
  getPlaygroundProgress,
  getCurriculumsMetadata,
  getCurriculum,
  getLanguageProgress,
} from "./playgroundApi";

// Progress needs a logged-in user; public pages (home, /playground) render
// without it instead of showing a "failed to load" error. Keyed by user so a
// different account never sees cached progress from the previous one.
// (email is used because the login response's user object has no _id.)
export const usePlaygroundProgress = () => {
  const userKey = useSelector((state) => state.auth.user?.email);
  return useQuery({
    queryKey: ["playground", "progress", "user", userKey],
    queryFn: getPlaygroundProgress,
    enabled: !!userKey,
    staleTime: 5 * 60 * 1000,
  });
};

export const useCurriculumsMetadata = () =>
  useQuery({ queryKey: ["curriculum", "metadata"], queryFn: getCurriculumsMetadata, staleTime: 5 * 60 * 1000 });

export const useCurriculum = (language) =>
  useQuery({ queryKey: ["curriculum", language], queryFn: () => getCurriculum(language), enabled: !!language, staleTime: 5 * 60 * 1000 });

export const useLanguageProgress = (language) =>
  useQuery({ queryKey: ["playground", "progress", language], queryFn: () => getLanguageProgress(language), enabled: !!language, staleTime: 5 * 60 * 1000 });
