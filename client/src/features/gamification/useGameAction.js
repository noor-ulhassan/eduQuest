import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { celebrate } from "./celebrate";
import { refreshGamification } from "./useGamification";

/** Run something that spends or collects rewards, then update the screen. */
export const useGameAction = (action, { onSuccess } = {}) =>
  useMutation({
    mutationFn: action,
    onSuccess: (result, input) => {
      celebrate(result);
      refreshGamification();
      onSuccess?.(result, input);
    },
    onError: (err) =>
      toast.error(err.response?.data?.message || "That didn't work. Please try again."),
  });
