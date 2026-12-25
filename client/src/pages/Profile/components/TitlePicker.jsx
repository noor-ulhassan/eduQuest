import { useId, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "sonner";
import { updateUserStats } from "@/features/auth/authSlice";
import { saveSettings } from "@/features/gamification/gamificationApi";
import { refreshGamification, useAchievements } from "@/features/gamification/useGamification";

const TitlePicker = () => {
  const id = useId();
  const dispatch = useDispatch();
  const activeTitle = useSelector((state) => state.auth.user?.activeTitle);
  const { data, isPending, isError } = useAchievements();
  // The choice being saved, so the select shows it before the server answers.
  const [saving, setSaving] = useState(null);

  const titles = data?.titles ?? [];

  const handleChange = async (event) => {
    const title = event.target.value;
    setSaving(title);
    try {
      const { user } = await saveSettings({ activeTitle: title });
      dispatch(updateUserStats(user));
      refreshGamification();
      toast.success(title ? "Title updated" : "Title removed");
    } catch (error) {
      toast.error(error?.response?.data?.message || "Couldn't save your title");
    } finally {
      setSaving(null);
    }
  };

  const renderBody = () => {
    if (isPending) {
      return (
        <div role="status" aria-label="Loading titles">
          <div className="h-10 animate-pulse rounded-lg bg-white/5" />
        </div>
      );
    }
    if (isError && !data) {
      return <p role="alert" className="text-sm text-zinc-500">Couldn&apos;t load your titles. Try again later.</p>;
    }
    if (titles.length === 0) {
      return <p className="text-sm text-zinc-500">Earn an Epic or Legendary badge to unlock a title.</p>;
    }

    return (
      <select
        id={id}
        value={saving ?? activeTitle ?? data.activeTitle ?? ""}
        onChange={handleChange}
        disabled={saving !== null}
        className="w-full rounded-lg border border-white/10 bg-[#0A0A0B] px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/60 disabled:opacity-50"
      >
        <option value="">No title</option>
        {titles.map((title) => (
          <option key={title} value={title}>{title}</option>
        ))}
      </select>
    );
  };

  return (
    <section className="rounded-2xl border border-white/10 bg-[#111111] p-4">
      <h2 className="mb-3 text-sm font-bold text-metallic">
        {titles.length > 0 ? <label htmlFor={id}>Profile title</label> : "Profile title"}
      </h2>
      {renderBody()}
    </section>
  );
};

export default TitlePicker;
