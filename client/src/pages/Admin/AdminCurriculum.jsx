import React, { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getCurriculum,
  getCurriculumsMetadata,
  createCurriculum,
  deleteCurriculum,
  updateCurriculumSettings,
  addChapter,
  updateChapter,
  deleteChapter,
  addProblem,
  updateProblem,
  deleteProblem,
  generateProblems,
} from "../../features/playground/playgroundApi";
import { getAdminCourses } from "../../features/workspace/courseApi";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import {
  Code, Edit3, Plus, Trash2, Save, X, Settings,
  ChevronDown, ChevronRight, Layers, Sparkles,
  Loader2, BookOpen, PenLine,
} from "lucide-react";

// Display label for a language key
const LANG_LABEL = (lang) => {
  const found = [...CODE_RUNNER_LANGS, ...LIVE_PREVIEW_LANGS].find((l) => l.key === lang);
  return found ? found.label : lang.charAt(0).toUpperCase() + lang.slice(1);
};

// Languages supported by the self-hosted Piston instance (mirrors server/routes/codeRoutes.js PISTON_LANG_MAP)
const CODE_RUNNER_LANGS = [
  { key: "javascript", label: "JavaScript" },
  { key: "typescript", label: "TypeScript" },
  { key: "python",     label: "Python"     },
  { key: "java",       label: "Java"       },
  { key: "c++",        label: "C++"        },
  { key: "c",          label: "C"          },
  { key: "go",         label: "Go"         },
  { key: "rust",       label: "Rust"       },
  { key: "kotlin",     label: "Kotlin"     },
  { key: "ruby",       label: "Ruby"       },
  { key: "php",        label: "PHP"        },
  { key: "csharp",     label: "C#"         },
  { key: "swift",      label: "Swift"      },
  { key: "dart",       label: "Dart"       },
];

const LIVE_PREVIEW_LANGS = [
  { key: "html",  label: "HTML"  },
  { key: "css",   label: "CSS"   },
];

const EXECUTION_MODES = [
  { value: "piston",      label: "Code Runner",    desc: "Compiled & interpreted languages — output printed to terminal." },
  { value: "livepreview", label: "Live Preview",   desc: "HTML / CSS — renders inside a browser iframe with live updates." },
  { value: "react",       label: "React Preview",  desc: "React/JSX — iframe with Babel + ReactDOM. Full component preview." },
];

// Full Tailwind class strings (no template interpolation — JIT needs literal strings)
const MODE_BADGE = {
  piston:      "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
  livepreview: "text-sky-400 bg-sky-500/10 border-sky-500/30",
  react:       "text-cyan-400 bg-cyan-500/10 border-cyan-500/30",
};
const MODE_ACTIVE = {
  piston:      "border-emerald-500/50 bg-emerald-500/15 text-emerald-400",
  livepreview: "border-sky-500/50 bg-sky-500/15 text-sky-400",
  react:       "border-cyan-500/50 bg-cyan-500/15 text-cyan-400",
};
const MODE_CARD_ACTIVE = {
  piston:      "border-emerald-500/60 bg-emerald-500/10",
  livepreview: "border-sky-500/60 bg-sky-500/10",
  react:       "border-cyan-500/60 bg-cyan-500/10",
};
const MODE_LABEL = {
  piston:      "text-emerald-400",
  livepreview: "text-sky-400",
  react:       "text-cyan-400",
};

const inputCls = "w-full bg-[#0a0a0a] border border-white/10 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-indigo-500 text-sm";

// ── Problem Modal ─────────────────────────────────────────────────────────────
function ProblemModal({ problem: init, language, chapterId, onClose, onSaved }) {
  const [p, setP] = useState({
    hints: [""],
    ...init,
  });
  const [saving, setSaving] = useState(false);
  const isEdit = !!init._isEdit;

  const set = (k, v) => setP((prev) => ({ ...prev, [k]: v }));

  const handleSave = async () => {
    if (!p.title?.trim() || !p.id?.trim()) { toast.error("ID and title required"); return; }
    setSaving(true);
    try {
      const payload = { ...p, hints: (p.hints || []).filter((h) => h.trim()) };
      if (isEdit) {
        await updateProblem(language, p.id, payload);
        toast.success("Problem updated");
      } else {
        await addProblem(language, chapterId, payload);
        toast.success("Problem added");
      }
      onSaved();
      onClose();
    } catch { toast.error("Failed to save problem"); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-[#111] border border-white/10 rounded-2xl shadow-2xl p-6"
      >
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Code className="text-indigo-400 w-5 h-5" />
            {isEdit ? "Edit Problem" : "New Problem"}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full text-zinc-400"><X size={18} /></button>
        </div>

        <div className="space-y-5">
          {/* ID + Title */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5">Problem ID</label>
              <input className={inputCls} value={p.id || ""} onChange={(e) => set("id", e.target.value)} placeholder="e.g. js_vars_1" disabled={isEdit} />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5">Title</label>
              <input className={inputCls} value={p.title || ""} onChange={(e) => set("title", e.target.value)} placeholder="Problem Title" />
            </div>
          </div>

          {/* Difficulty + XP */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5">Difficulty</label>
              <select className={inputCls} value={p.difficulty || "Easy"} onChange={(e) => set("difficulty", e.target.value)}>
                {["Easy", "Medium", "Hard", "Expert"].map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5">XP Reward</label>
              <input type="number" className={inputCls} value={p.xp || 10} onChange={(e) => set("xp", Number(e.target.value))} />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5">Description</label>
            <textarea className={`${inputCls} min-h-[100px] resize-y`} value={p.description || ""} onChange={(e) => set("description", e.target.value)} placeholder="Explain the task…" />
          </div>

          {/* Starter Code */}
          <div>
            <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5">Starter Code</label>
            <textarea
              className={`${inputCls} min-h-[120px] resize-y font-mono text-emerald-400`}
              value={typeof p.starterCode === "string" ? p.starterCode : ""}
              onChange={(e) => set("starterCode", e.target.value)}
              placeholder="// starter code shown to the student"
            />
          </div>

          {/* Test Function */}
          <div>
            <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5 flex items-center justify-between">
              <span>Test Function / Grading Logic</span>
              {["html", "css", "react"].includes(language) && (
                <span className="text-[9px] text-zinc-600 normal-case">iframe JS: return {"{"} success, message {"}"}</span>
              )}
              {["javascript", "python"].includes(language) && (
                <span className="text-[9px] text-zinc-600 normal-case">appended to code: print JSON line {"{"}"success":true{","}"message":"..."{"}"}</span>
              )}
            </label>
            <textarea className={`${inputCls} min-h-[120px] resize-y font-mono text-yellow-400`} value={p.testFunction || ""} onChange={(e) => set("testFunction", e.target.value)} placeholder="Grading logic…" />
          </div>

          {/* Base HTML — only for HTML/CSS */}
          {(language === "css" || language === "html") && (
            <div>
              <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5">Base HTML <span className="text-zinc-600 normal-case font-normal">(injected into iframe)</span></label>
              <textarea className={`${inputCls} min-h-[80px] resize-y font-mono text-orange-400`} value={p.baseHtml || ""} onChange={(e) => set("baseHtml", e.target.value)} placeholder="<div id='box'></div>" />
            </div>
          )}

          {/* Hints */}
          <div>
            <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-2">Hints</label>
            <div className="space-y-2">
              {(p.hints || []).map((h, i) => (
                <div key={i} className="flex gap-2">
                  <input className={`${inputCls} flex-1`} value={h} onChange={(e) => { const nh = [...p.hints]; nh[i] = e.target.value; set("hints", nh); }} placeholder={`Hint ${i + 1}`} />
                  <button onClick={() => set("hints", p.hints.filter((_, idx) => idx !== i))} className="p-2 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-red-400 shrink-0"><X size={14} /></button>
                </div>
              ))}
              <button onClick={() => set("hints", [...(p.hints || []), ""])} className="text-xs font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 mt-1">
                <Plus size={14} /> Add Hint
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3 pt-5 border-t border-white/10">
          <button onClick={onClose} className="px-5 py-2.5 rounded-lg font-bold text-sm text-zinc-400 hover:text-white hover:bg-white/5 transition-colors">Cancel</button>
          <button onClick={handleSave} disabled={saving} className="px-5 py-2.5 rounded-lg font-bold text-sm text-white bg-indigo-600 hover:bg-indigo-500 flex items-center gap-2 disabled:opacity-50 transition-all">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} {isEdit ? "Update" : "Add Problem"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}

// ── Chapter Row ───────────────────────────────────────────────────────────────
function ChapterRow({ chapter, expanded, onToggle, onEdit, onDelete, onAddProblem, onEditProblem, onDeleteProblem, onGenerate, courses, generating }) {
  return (
    <div className="bg-[#111] border border-white/10 rounded-2xl overflow-hidden">
      <div className="w-full px-5 py-4 flex items-center justify-between hover:bg-white/5 transition-colors">
        <button onClick={onToggle} className="flex items-center gap-4 flex-1 text-left">
          <div className="w-9 h-9 rounded-lg bg-indigo-500/10 flex items-center justify-center text-indigo-400 shrink-0">
            <Layers size={18} />
          </div>
          <div>
            <h3 className="font-bold text-base">{chapter.title}</h3>
            <p className="text-xs text-zinc-500">{chapter.problems.length} problems{chapter.description ? ` · ${chapter.description}` : ""}</p>
          </div>
          {expanded ? <ChevronDown className="text-zinc-500 ml-2 w-4 h-4" /> : <ChevronRight className="text-zinc-500 ml-2 w-4 h-4" />}
        </button>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onGenerate}
            disabled={generating}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-indigo-400 hover:text-indigo-300 border border-indigo-500/30 rounded-lg transition-colors disabled:opacity-50"
            title="Generate problems with AI"
          >
            {generating ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            AI Generate
          </button>
          <button onClick={onEdit} className="p-2 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white transition-colors" title="Rename chapter"><PenLine size={14} /></button>
          <button onClick={onDelete} className="p-2 hover:bg-red-500/10 rounded-lg text-zinc-600 hover:text-red-400 transition-colors" title="Delete chapter"><Trash2 size={14} /></button>
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="border-t border-white/5 bg-[#0a0a0a]"
          >
            <div className="p-4 space-y-2">
              {chapter.problems.length === 0 && (
                <p className="text-xs text-zinc-600 text-center py-3">No problems yet. Add one manually or use AI Generate.</p>
              )}
              {chapter.problems.map((prob) => {
                const linked = prob.courseChapterLink?.courseId;
                const linkedCourseName = linked ? courses.find((c) => c.courseId === linked)?.name : null;
                return (
                  <div key={prob.id} className="flex items-center justify-between p-3.5 rounded-xl border border-white/5 bg-[#111] hover:border-white/10 transition-all group">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border shrink-0 ${
                        prob.difficulty === "Easy" ? "bg-green-500/10 text-green-400 border-green-500/20" :
                        prob.difficulty === "Medium" ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/20" :
                        prob.difficulty === "Hard" ? "bg-red-500/10 text-red-400 border-red-500/20" :
                        "bg-purple-500/10 text-purple-400 border-purple-500/20"
                      }`}>{prob.difficulty}</span>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-white truncate">{prob.title}</p>
                        <p className="text-xs text-zinc-600">
                          {prob.xp} XP · {prob.id}
                          {linkedCourseName && (
                            <span className="ml-2 text-indigo-400">· linked → {linkedCourseName} Ch {prob.courseChapterLink.chapterIndex + 1}</span>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                      <button onClick={() => onEditProblem(prob)} className="p-2 bg-white/5 hover:bg-white/10 rounded-lg text-zinc-300"><Edit3 size={14} /></button>
                      <button onClick={() => onDeleteProblem(prob.id)} className="p-2 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-red-400"><Trash2 size={14} /></button>
                    </div>
                  </div>
                );
              })}

              <button
                onClick={onAddProblem}
                className="w-full p-3 rounded-xl border border-dashed border-white/20 text-zinc-400 hover:text-white hover:border-white/40 hover:bg-white/5 transition-all flex items-center justify-center gap-2 font-bold text-sm"
              >
                <Plus size={16} /> Add Problem
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────
const AdminCurriculum = () => {
  const queryClient = useQueryClient();
  const [selectedLanguage, setSelectedLanguage] = useState(null);
  const [curriculum, setCurriculum] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedChapter, setExpandedChapter] = useState(null);
  const [courses, setCourses] = useState([]);
  const [existingLanguages, setExistingLanguages] = useState([]);
  const [playgroundsMetadata, setPlaygroundsMetadata] = useState([]);

  // Problem modal
  const [problemModal, setProblemModal] = useState(null);

  // Chapter modal
  const [chapterModal, setChapterModal] = useState(null);
  const [chapterForm, setChapterForm] = useState({ title: "", description: "" });
  const [savingChapter, setSavingChapter] = useState(false);

  // AI generate
  const [generatingChapterId, setGeneratingChapterId] = useState(null);
  const [generateCount] = useState(2);

  // Create curriculum modal
  const [createModal, setCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({ language: "", title: "", executionMode: "piston" });
  const [creatingCurriculum, setCreatingCurriculum] = useState(false);

  // Execution mode edit
  const [modeEditOpen, setModeEditOpen] = useState(false);
  const [savingMode, setSavingMode] = useState(false);

  // Load metadata (all existing playgrounds) + courses
  useEffect(() => {
    getAdminCourses().then((d) => setCourses(d || [])).catch(() => {});
    getCurriculumsMetadata()
      .then((res) => {
        const meta = res.metadata || [];
        setPlaygroundsMetadata(meta);
        setExistingLanguages(meta.map((m) => m.language));
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, []);

  const fetchCurriculum = async (lang) => {
    setIsLoading(true);
    queryClient.invalidateQueries({ queryKey: ["curriculum", lang] });
    try {
      const res = await getCurriculum(lang);
      setCurriculum(res.curriculum || null);
    } catch { setCurriculum(null); }
    finally { setIsLoading(false); }
  };

  useEffect(() => {
    if (selectedLanguage) fetchCurriculum(selectedLanguage);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch only when the selected language changes
  }, [selectedLanguage]);

  // ── Curriculum create ──
  const handleCreateCurriculum = async () => {
    const lang = createForm.executionMode === "react" ? "react" : createForm.language.trim().toLowerCase();
    if (!lang) { toast.error("Select a language"); return; }
    if (!createForm.title.trim()) { toast.error("Title required"); return; }
    setCreatingCurriculum(true);
    try {
      await createCurriculum({ language: lang, title: createForm.title, executionMode: createForm.executionMode });
      toast.success("Playground created!");
      const metaRes = await getCurriculumsMetadata();
      const meta = metaRes.metadata || [];
      setPlaygroundsMetadata(meta);
      setExistingLanguages(meta.map((m) => m.language));
      setCreateModal(false);
      setCreateForm({ language: "", title: "", executionMode: "piston" });
      setSelectedLanguage(lang);
    } catch (e) { toast.error(e?.response?.data?.message || "Failed to create playground"); }
    finally { setCreatingCurriculum(false); }
  };

  // ── Chapter save ──
  const handleSaveChapter = async () => {
    if (!chapterForm.title.trim()) { toast.error("Title required"); return; }
    setSavingChapter(true);
    try {
      if (chapterModal.mode === "add") {
        await addChapter(selectedLanguage, chapterForm);
        toast.success("Chapter added");
      } else {
        await updateChapter(selectedLanguage, chapterModal.chapter.id, chapterForm);
        toast.success("Chapter updated");
      }
      setChapterModal(null);
      fetchCurriculum(selectedLanguage);
    } catch { toast.error("Failed to save chapter"); }
    finally { setSavingChapter(false); }
  };

  const handleDeleteChapter = async (chapterId, chapterTitle) => {
    if (!window.confirm(`Delete chapter "${chapterTitle}" and all its problems?`)) return;
    try {
      await deleteChapter(selectedLanguage, chapterId);
      toast.success("Chapter deleted");
      fetchCurriculum(selectedLanguage);
    } catch { toast.error("Failed to delete chapter"); }
  };

  // ── Problem delete ──
  const handleDeleteProblem = async (problemId) => {
    if (!window.confirm("Delete this problem?")) return;
    try {
      await deleteProblem(selectedLanguage, problemId);
      toast.success("Problem deleted");
      fetchCurriculum(selectedLanguage);
    } catch { toast.error("Failed to delete problem"); }
  };

  // ── AI Generate ──
  const handleGenerate = async (chapter) => {
    setGeneratingChapterId(chapter.id);
    try {
      await generateProblems(selectedLanguage, chapter.id, { chapterTitle: chapter.title, count: generateCount });
      toast.success(`${generateCount} problems generated!`);
      fetchCurriculum(selectedLanguage);
    } catch { toast.error("AI generation failed"); }
    finally { setGeneratingChapterId(null); }
  };

  // ── Execution mode change ──
  const handleSaveMode = async (newMode) => {
    setSavingMode(true);
    try {
      const res = await updateCurriculumSettings(selectedLanguage, { executionMode: newMode });
      setCurriculum(res.curriculum);
      toast.success("Execution mode updated");
      setModeEditOpen(false);
    } catch { toast.error("Failed to update mode"); }
    finally { setSavingMode(false); }
  };

  // ── Curriculum delete ──
  const handleDeleteCurriculum = async () => {
    if (!window.confirm(`Delete the entire ${LANG_LABEL(selectedLanguage)} playground and all its chapters/problems? This cannot be undone.`)) return;
    try {
      await deleteCurriculum(selectedLanguage);
      queryClient.invalidateQueries({ queryKey: ["curriculum", selectedLanguage] });
      queryClient.invalidateQueries({ queryKey: ["curriculum", "metadata"] });
      toast.success(`${LANG_LABEL(selectedLanguage)} playground deleted`);
      const remaining = existingLanguages.filter((l) => l !== selectedLanguage);
      setExistingLanguages(remaining);
      setPlaygroundsMetadata((prev) => prev.filter((p) => p.language !== selectedLanguage));
      setSelectedLanguage(null);
      setCurriculum(null);
    } catch { toast.error("Failed to delete playground"); }
  };


  return (
    <div className="min-h-screen bg-[#0a0a0a] pt-20 pb-24 text-white font-sans">

      {/* Header */}
      <div className="max-w-6xl mx-auto px-6 mb-8">
        <div className="flex items-center justify-between">
          <div>
            {selectedLanguage && (
              <button
                onClick={() => { setSelectedLanguage(null); setCurriculum(null); }}
                className="flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-300 mb-2 transition-colors"
              >
                ← Playground Management
              </button>
            )}
            <h1 className="text-3xl font-bold tracking-tight">Playground Management</h1>
            <p className="text-zinc-400 text-sm mt-1">Create and manage language practice environments for students</p>
          </div>
          <button
            onClick={() => { setCreateForm({ language: "", title: "", executionMode: "piston" }); setCreateModal(true); }}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm transition-colors"
          >
            <Plus size={15} /> New Playground
          </button>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6">
        {isLoading ? (
          <div className="h-64 flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
          </div>
        ) : !selectedLanguage ? (
          /* ── GRID VIEW ── */
          playgroundsMetadata.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 border-2 border-dashed border-white/10 rounded-2xl gap-4">
              <BookOpen className="w-12 h-12 text-zinc-600" />
              <div className="text-center">
                <p className="font-bold text-zinc-400">No playgrounds yet</p>
                <p className="text-sm text-zinc-600 mt-1">Click <span className="text-indigo-400 font-bold">New Playground</span> to create your first one.</p>
              </div>
              <button
                onClick={() => { setCreateForm({ language: "", title: "", executionMode: "piston" }); setCreateModal(true); }}
                className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl transition-colors"
              >
                <Plus size={14} /> New Playground
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {playgroundsMetadata.map((pg) => (
                <div key={pg.language} className="bg-[#111] border border-white/10 rounded-2xl p-5 flex flex-col gap-3 hover:border-white/20 transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-white leading-tight">{pg.title}</h3>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border shrink-0 capitalize ${MODE_BADGE[pg.executionMode] || MODE_BADGE.piston}`}>
                      {EXECUTION_MODES.find((m) => m.value === pg.executionMode)?.label || "Code Runner"}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 text-zinc-400 border border-white/5">{pg.totalChapters} chapters</span>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/5 text-zinc-400 border border-white/5">{pg.totalProblems} problems</span>
                  </div>
                  <div className="flex items-center gap-2 mt-auto pt-2">
                    <button
                      onClick={() => setSelectedLanguage(pg.language)}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-bold transition-colors border border-white/5"
                    >
                      <PenLine className="w-3.5 h-3.5" /> View / Edit
                    </button>
                    <button
                      onClick={async () => {
                        if (!window.confirm(`Delete the ${LANG_LABEL(pg.language)} playground and all its chapters/problems? This cannot be undone.`)) return;
                        try {
                          await deleteCurriculum(pg.language);
                          setPlaygroundsMetadata((prev) => prev.filter((p) => p.language !== pg.language));
                          setExistingLanguages((prev) => prev.filter((l) => l !== pg.language));
                          toast.success(`${LANG_LABEL(pg.language)} playground deleted`);
                        } catch { toast.error("Failed to delete playground"); }
                      }}
                      className="flex items-center justify-center px-3 py-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold border border-red-500/20 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          /* ── DETAIL VIEW ── */
          <div className="space-y-5">
            {!curriculum ? (
              <div className="flex flex-col items-center justify-center py-20 border border-dashed border-white/10 rounded-2xl gap-4">
                <BookOpen className="w-10 h-10 text-zinc-600" />
                <p className="font-bold text-zinc-300">No {LANG_LABEL(selectedLanguage)} playground</p>
                <button
                  onClick={() => { setCreateForm({ language: selectedLanguage, title: "", executionMode: "piston" }); setCreateModal(true); }}
                  className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl transition-colors"
                >
                  <Plus size={14} /> New Playground
                </button>
              </div>
            ) : (
            <div className="space-y-5">
            {/* Curriculum header */}
            <div className="bg-[#111] border border-white/10 rounded-2xl p-5 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">{curriculum.title}</h2>
                {curriculum.subtitle && <p className="text-sm text-zinc-400 mt-0.5">{curriculum.subtitle}</p>}
                <div className="mt-2 flex items-center gap-2">
                  {!modeEditOpen ? (
                    <>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border capitalize ${MODE_BADGE[curriculum.executionMode] || MODE_BADGE.piston}`}>
                        {EXECUTION_MODES.find(m => m.value === (curriculum.executionMode || "piston"))?.label || curriculum.executionMode || "piston"}
                      </span>
                      <button onClick={() => setModeEditOpen(true)} className="text-[10px] text-zinc-500 hover:text-zinc-300 underline transition-colors">change mode</button>
                    </>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 items-center">
                      {EXECUTION_MODES.map((m) => (
                        <button
                          key={m.value}
                          disabled={savingMode}
                          onClick={() => handleSaveMode(m.value)}
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-lg border transition-all disabled:opacity-50 ${
                            (curriculum.executionMode || "piston") === m.value
                              ? MODE_ACTIVE[m.value]
                              : "border-white/10 text-zinc-400 hover:border-white/20 hover:text-zinc-200"
                          }`}
                        >
                          {savingMode ? <Loader2 size={10} className="animate-spin inline mr-1" /> : null}{m.label}
                        </button>
                      ))}
                      <button onClick={() => setModeEditOpen(false)} className="text-[10px] text-zinc-600 hover:text-zinc-400 ml-1">cancel</button>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-2xl font-black text-indigo-400">{curriculum.chapters.length}</div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Chapters</div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-black text-indigo-400">
                    {curriculum.chapters.reduce((s, c) => s + c.problems.length, 0)}
                  </div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Problems</div>
                </div>
                <button
                  onClick={handleDeleteCurriculum}
                  className="flex items-center gap-2 px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 font-bold text-sm rounded-xl border border-red-500/20 transition-colors"
                >
                  <Trash2 size={15} /> Delete Playground
                </button>
                <button
                  onClick={() => { setChapterForm({ title: "", description: "" }); setChapterModal({ mode: "add" }); }}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm rounded-xl transition-colors"
                >
                  <Plus size={15} /> Add Chapter
                </button>
              </div>
            </div>

            {/* Chapters */}
            <div className="space-y-3">
              {curriculum.chapters.length === 0 && (
                <div className="text-center py-12 text-zinc-500 text-sm border border-dashed border-white/10 rounded-2xl">
                  No chapters yet. Click "Add Chapter" to get started.
                </div>
              )}
              {curriculum.chapters.map((chapter) => (
                <ChapterRow
                  key={chapter.id}
                  chapter={chapter}
                  language={selectedLanguage}
                  expanded={expandedChapter === chapter.id}
                  onToggle={() => setExpandedChapter(expandedChapter === chapter.id ? null : chapter.id)}
                  onEdit={() => { setChapterForm({ title: chapter.title, description: chapter.description || "" }); setChapterModal({ mode: "edit", chapter }); }}
                  onDelete={() => handleDeleteChapter(chapter.id, chapter.title)}
                  onAddProblem={() => setProblemModal({ chapterId: chapter.id, problem: { id: `prob_${Date.now()}`, title: "", difficulty: "Easy", xp: 10, description: "", starterCode: "", hints: [""] } })}
                  onEditProblem={(prob) => setProblemModal({ chapterId: chapter.id, problem: { ...prob, _isEdit: true, courseChapterLink: prob.courseChapterLink || { courseId: null, chapterIndex: null } } })}
                  onDeleteProblem={handleDeleteProblem}
                  onGenerate={() => handleGenerate(chapter)}
                  courses={courses}
                  generating={generatingChapterId === chapter.id}
                />
              ))}
            </div>
          </div>
            )}
          </div>
        )}
      </div>

      {/* Chapter modal */}
      {chapterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md bg-[#111] border border-white/10 rounded-2xl shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg">{chapterModal.mode === "add" ? "Add Chapter" : "Rename Chapter"}</h3>
              <button onClick={() => setChapterModal(null)} className="text-zinc-500 hover:text-white"><X size={18} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5">Chapter Title</label>
                <input className={inputCls} value={chapterForm.title} onChange={(e) => setChapterForm({ ...chapterForm, title: e.target.value })} placeholder="e.g. Variables & Data Types" autoFocus />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5">Description (optional)</label>
                <input className={inputCls} value={chapterForm.description} onChange={(e) => setChapterForm({ ...chapterForm, description: e.target.value })} placeholder="Short description…" />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-3 pt-4 border-t border-white/10">
              <button onClick={() => setChapterModal(null)} className="px-4 py-2 text-sm text-zinc-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors font-bold">Cancel</button>
              <button onClick={handleSaveChapter} disabled={savingChapter} className="px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg flex items-center gap-2 disabled:opacity-50 transition-colors">
                {savingChapter ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                {chapterModal.mode === "add" ? "Add Chapter" : "Save"}
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Problem modal */}
      {problemModal && (
        <ProblemModal
          problem={problemModal.problem}
          language={selectedLanguage}
          chapterId={problemModal.chapterId}
          onClose={() => setProblemModal(null)}
          onSaved={() => fetchCurriculum(selectedLanguage)}
        />
      )}

      {/* Create Playground modal */}
      {createModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-[#111] border border-white/10 rounded-2xl shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Plus className="text-indigo-400 w-5 h-5" /> New Playground
              </h3>
              <button onClick={() => setCreateModal(false)} className="text-zinc-500 hover:text-white"><X size={18} /></button>
            </div>

            <div className="space-y-5">
              {/* Step 1 — Execution Mode */}
              <div>
                <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-2">Execution Mode</label>
                <div className="grid grid-cols-2 gap-2">
                  {EXECUTION_MODES.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setCreateForm((f) => ({ ...f, executionMode: m.value, language: "" }))}
                      className={`text-left p-3 rounded-xl border transition-all ${
                        createForm.executionMode === m.value
                          ? MODE_CARD_ACTIVE[m.value]
                          : "border-white/10 bg-white/3 hover:border-white/15"
                      }`}
                    >
                      <p className={`text-xs font-bold mb-0.5 ${createForm.executionMode === m.value ? MODE_LABEL[m.value] : "text-zinc-300"}`}>{m.label}</p>
                      <p className="text-[10px] text-zinc-500 leading-tight">{m.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Step 2 — Language */}
              {createForm.executionMode !== "react" && (
                <div>
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-2">Language</label>
                  <div className="flex flex-wrap gap-1.5">
                    {(createForm.executionMode === "piston" ? CODE_RUNNER_LANGS : LIVE_PREVIEW_LANGS).map((l) => (
                      <button
                        key={l.key}
                        type="button"
                        onClick={() => setCreateForm((f) => ({ ...f, language: l.key }))}
                        className={`px-3 py-1.5 text-xs font-bold rounded-lg border transition-all ${
                          createForm.language === l.key
                            ? "bg-indigo-500/15 border-indigo-500/50 text-indigo-400"
                            : "border-white/10 text-zinc-400 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        {l.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Step 3 — Title */}
              <div>
                <label className="block text-[10px] font-bold text-zinc-500 uppercase mb-1.5">Title <span className="text-red-400">*</span></label>
                <input
                  className={inputCls}
                  value={createForm.title}
                  onChange={(e) => setCreateForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. Python Programming"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-white/10">
                <button onClick={() => setCreateModal(false)} className="px-4 py-2 text-sm text-zinc-400 hover:text-white hover:bg-white/5 rounded-lg font-bold transition-colors">Cancel</button>
                <button
                  onClick={handleCreateCurriculum}
                  disabled={creatingCurriculum || !createForm.language.trim() || !createForm.title.trim()}
                  className="px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-lg flex items-center gap-2 disabled:opacity-50 transition-colors"
                >
                  {creatingCurriculum ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                  Create Playground
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default AdminCurriculum;
