import {
  Award, BookMarked, BookOpen, Brain, Code2, Compass, Crown, FileQuestion, Flame, Globe, GraduationCap,
  Layers, Library, Lock, Moon, Mountain, Play, RotateCcw, Sparkles, Star, Swords, Target, TrendingUp, Trophy, Zap,
} from "lucide-react";

// The server names icons for badges and quests; this turns a name into a picture.
const ICONS = {
  Award, BookMarked, BookOpen, Brain, Code2, Compass, Crown, FileQuestion, Flame, Globe, GraduationCap,
  Layers, Library, Lock, Moon, Mountain, Play, RotateCcw, Sparkles, Star, Swords, Target, TrendingUp, Trophy, Zap,
};

export default function BadgeIcon({ name, ...props }) {
  const Icon = ICONS[name] || Award;
  return <Icon aria-hidden="true" {...props} />;
}
