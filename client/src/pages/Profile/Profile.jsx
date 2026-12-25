import React, { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { Trophy } from "lucide-react";
import ProfileHeader from "./components/ProfileHeader";
import UserStats from "./components/UserStats";
import CompetitionStats from "@/pages/Homepage/components/CompetitionStats";
import EmptyState from "./components/EmptyState";
import EditProfileModal from "./components/EditProfileModal";
import SkillsDialog from "./components/SkillsDialog";
import AchievementsPanel from "@/components/gamification/AchievementsPanel";
import ActivityHeatmap from "./components/ActivityHeatmap";
import RewardHistory from "./components/RewardHistory";
import TitlePicker from "./components/TitlePicker";
import { useNavigate } from "react-router-dom";

const Profile = () => {
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const { user } = useSelector((state) => state.auth);
  const [skills, setSkills] = useState(user?.skills || []);
  const navigate = useNavigate();


  useEffect(() => {
    if (user?.skills) {
      setSkills(user.skills);
    }
  }, [user]);


  if (!user) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex items-center justify-center text-white">
        <EmptyState message="Loading profile..." />
      </div>
    );
  }

  return (
    <div className="bg-[#0A0A0B] text-white selection:bg-orange-500/30 font-sans min-h-screen py-4 sm:py-6">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <ProfileHeader
          displayName={user.name}
          username={user.username || user.email?.split("@")[0]}
          joinedDate={new Date(user.createdAt).toLocaleDateString("en-US", {
            month: "long",
            year: "numeric",
          })}
          followers={user.followers?.length || 0}
          following={user.following?.length || 0}
          onEdit={() => setIsEditModalOpen(true)}
        />

        <div className="grid grid-cols-1 xl:grid-cols-[2fr_1fr] gap-6 sm:gap-8 mt-8 sm:mt-12 lg:mt-16">
          <div className="min-w-0 space-y-6">
            <ActivityHeatmap />
            <section className="rounded-2xl border border-white/10 bg-[#111111] p-4 sm:p-6">
              <h2 className="mb-4 font-bold text-metallic">Achievements</h2>
              <AchievementsPanel />
            </section>
            <CompetitionStats />
            <RewardHistory />
          </div>

          <div className="space-y-8">
            <UserStats
              username={user.username || "newbie"}
              level={user.level || 1}
              totalXP={user.xp || 0}
              rank={user.league || "Bronze"}
              badges={user.badges?.length || 0}
              dayStreak={user.dayStreak || 0}
            />
            <TitlePicker />
            <SkillsDialog skills={skills} />
            <button
              onClick={() => navigate("/leaderboard")}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-gradient-to-r from-yellow-950/30 to-[#111] border border-yellow-500/30 text-sm font-bold text-white hover:border-yellow-500/60 hover:from-yellow-950/50 transition-colors"
            >
              <span className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-yellow-400" />
                Leaderboard
              </span>
              <span className="text-yellow-500 text-sm">→</span>
            </button>

          </div>
        </div>
        {/* 🔹 Edit Profile Modal */}
        <EditProfileModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          initialData={{
            displayName: user.name,
            username: user.username,
            avatarUrl: user.avatarUrl,
            bannerUrl: user.bannerUrl,
          }}
        />
      </div>
    </div>
  );
};

export default Profile;
