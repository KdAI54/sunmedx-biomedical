import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  Cpu,
  Database,
  Download,
  Eye,
  Globe,
  HardDrive,
  Lock,
  Mail,
  Megaphone,
  Palette,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  Server,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  WifiOff,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { EQUIPMENT_TYPE_PRESETS, INITIAL_CMMS_STATE, SUNMEDX_MODULES } from '../data/seedData';
import { useCmms } from '../store/useCmmsStore';
import {
  CloudArchitectureConfig,
  ModuleId,
  StaffTrainingRecord,
  TrainingCourse,
  TrainingCourseModule,
} from '../types/cmms';

interface AiCourseDraft {
  title: string;
  category: TrainingCourse['category'];
  level: TrainingCourse['level'];
  mode: TrainingCourse['mode'];
  recommendedSeats: number;
  syllabus: string;
  modules: TrainingCourseModule[];
  competencyChecklist: string[];
}

export const TrainingCoursesView: React.FC = () => {
  const { state, authToken, addCourse } = useCmms();
  const [showAdd, setShowAdd] = useState(false);
  const [showAiBuilder, setShowAiBuilder] = useState(false);
  const [expandedCourseId, setExpandedCourseId] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    category: 'Equipment Operational Training' as TrainingCourse['category'],
    level: 'Basic' as TrainingCourse['level'],
    mode: 'Hands-On Clinical' as TrainingCourse['mode'],
    trainer: '',
    seats: 20,
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    syllabus: '',
  });

  const [aiInput, setAiInput] = useState({
    topic: '',
    audience: 'Multidisciplinary Clinical Team',
    level: 'Basic' as TrainingCourse['level'],
    mode: 'Hands-On Clinical' as TrainingCourse['mode'],
    focusNotes: '',
  });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiDraft, setAiDraft] = useState<AiCourseDraft | null>(null);
  const [draftTrainer, setDraftTrainer] = useState('Biomedical & Clinical Educator');
  const [draftStartDate, setDraftStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [draftEndDate, setDraftEndDate] = useState(new Date().toISOString().slice(0, 10));

  const topicSuggestions = Array.from(
    new Set([
      ...state.equipments.map((e) => `${e.name} (${e.equipmentType})`),
      ...EQUIPMENT_TYPE_PRESETS.slice(0, 6),
    ])
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    addCourse({
      ...form,
      trainer: form.trainer.trim() || 'Biomedical & Clinical Educator',
      syllabus: form.syllabus.trim() || 'Pre-use verification, safety alarms, and operational compliance.',
      modulesCount: 3,
      enrolled: 0,
      site: state.sites[0]?.name ?? 'Main Hospital',
    });
    setShowAdd(false);
    setForm((f) => ({ ...f, title: '', syllabus: '' }));
  };

  const handleGenerateAiCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.topic.trim()) return;
    setAiLoading(true);
    setAiError('');
    setAiDraft(null);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }

      const res = await fetch('/api/ai-course-builder', {
        method: 'POST',
        headers,
        body: JSON.stringify(aiInput),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError((data as { error?: string }).error || `AI Course Builder failed (${res.status}).`);
        return;
      }

      const parsed = data as AiCourseDraft;
      setAiDraft({
        title: parsed.title || aiInput.topic.trim(),
        category: parsed.category || 'Equipment Operational Training',
        level: parsed.level || aiInput.level,
        mode: parsed.mode || aiInput.mode,
        recommendedSeats: Number(parsed.recommendedSeats) || 20,
        syllabus: parsed.syllabus || '',
        modules: Array.isArray(parsed.modules) ? parsed.modules : [],
        competencyChecklist: Array.isArray(parsed.competencyChecklist) ? parsed.competencyChecklist : [],
      });
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI Course Builder service.');
    } finally {
      setAiLoading(false);
    }
  };

  const handlePublishAiDraft = () => {
    if (!aiDraft || !aiDraft.title.trim()) return;
    addCourse({
      title: aiDraft.title.trim(),
      category: aiDraft.category,
      level: aiDraft.level,
      mode: aiDraft.mode,
      trainer: draftTrainer.trim() || 'Biomedical & Clinical Educator',
      modulesCount: aiDraft.modules.length || 3,
      startDate: draftStartDate,
      endDate: draftEndDate,
      seats: aiDraft.recommendedSeats || 20,
      enrolled: 0,
      site: state.sites[0]?.name ?? 'Main Hospital',
      syllabus: aiDraft.syllabus.trim(),
      modules: aiDraft.modules,
      competencyChecklist: aiDraft.competencyChecklist,
      aiGenerated: true,
    });
    setAiDraft(null);
    setShowAiBuilder(false);
    setAiInput((prev) => ({ ...prev, topic: '', focusNotes: '' }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Hospital Equipment Operational Training, AI Curriculum Design &amp; Staff Competency Courses
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Training &amp; Courses</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setShowAiBuilder((s) => !s);
              setShowAdd(false);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-900 bg-white/80 backdrop-blur-md border border-white/85 hover:bg-white rounded-lg shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#0B7CB8]" />
            AI Course Builder
          </button>
          <button
            type="button"
            onClick={() => {
              setShowAdd((s) => !s);
              setShowAiBuilder(false);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create Course
          </button>
        </div>
      </div>

      {/* AI Course Builder Panel */}
      {showAiBuilder && (
        <section className="bg-white/75 backdrop-blur-xl border border-white/85 rounded-2xl p-6 space-y-6 shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/60">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-sky-50/90 border border-sky-100 text-[#0B7CB8] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">AI Biomedical Course Builder</h3>
                <p className="text-xs text-slate-500">
                  Generate structured clinical equipment modules, timings, and hands-on competency sign-off checklists
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleGenerateAiCourse} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <label className="block font-medium text-slate-700 mb-1.5">
                  Equipment Category or Training Topic *
                </label>
                <input
                  required
                  value={aiInput.topic}
                  onChange={(e) => setAiInput({ ...aiInput, topic: e.target.value })}
                  placeholder="e.g. Defibrillator & AED Safe Operation / ICU Ventilator Alarm Management"
                  className="w-full px-3.5 py-2 border border-slate-200/80 bg-white/85 rounded-lg focus:outline-none focus:border-[#0B7CB8]"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1.5">Target Audience</label>
                <select
                  value={aiInput.audience}
                  onChange={(e) => setAiInput({ ...aiInput, audience: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200/80 bg-white/85 rounded-lg"
                >
                  <option value="Multidisciplinary Clinical Team">Multidisciplinary Clinical Team</option>
                  <option value="Registered Nurse">Registered Nurse</option>
                  <option value="Respiratory Therapist">Respiratory Therapist</option>
                  <option value="Biomedical Engineer">Biomedical Engineer</option>
                  <option value="OT Technician">OT Technician</option>
                  <option value="Doctor / Resident">Doctor / Resident</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Level</label>
                  <select
                    value={aiInput.level}
                    onChange={(e) => setAiInput({ ...aiInput, level: e.target.value as TrainingCourse['level'] })}
                    className="w-full px-2.5 py-2 border border-slate-200/80 bg-white/85 rounded-lg"
                  >
                    <option value="Basic">Basic</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1.5">Mode</label>
                  <select
                    value={aiInput.mode}
                    onChange={(e) => setAiInput({ ...aiInput, mode: e.target.value as TrainingCourse['mode'] })}
                    className="w-full px-2.5 py-2 border border-slate-200/80 bg-white/85 rounded-lg"
                  >
                    <option value="Hands-On Clinical">Hands-On Clinical</option>
                    <option value="Classroom + Lab">Classroom + Lab</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-slate-500">Quick Topics:</span>
              {topicSuggestions.slice(0, 5).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setAiInput((p) => ({ ...p, topic: item }))}
                  className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white/75 border border-slate-200/80 hover:border-sky-400 rounded-md cursor-pointer transition-colors"
                >
                  {item}
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
              <div className="flex-1">
                <label className="block font-medium text-slate-700 mb-1.5">
                  Clinical Focus &amp; Safety Priorities (Optional)
                </label>
                <input
                  value={aiInput.focusNotes}
                  onChange={(e) => setAiInput({ ...aiInput, focusNotes: e.target.value })}
                  placeholder="e.g. Include pre-use safety checks, IS/IEC 60601-1 electrical precautions, and breakdown escalation"
                  className="w-full px-3.5 py-2 border border-slate-200/80 bg-white/85 rounded-lg focus:outline-none focus:border-[#0B7CB8]"
                />
              </div>
              <button
                type="submit"
                disabled={aiLoading || !aiInput.topic.trim()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`} />
                {aiLoading ? 'Building Curriculum...' : 'Generate Curriculum with AI'}
              </button>
            </div>
          </form>

          {aiError && (
            <div className="p-4 rounded-xl bg-red-50/90 border border-red-200 text-red-800 text-xs flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{aiError}</span>
            </div>
          )}

          {aiDraft && (
            <div className="pt-5 border-t border-slate-200/70 space-y-5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="font-semibold text-slate-900 text-sm">Generated Curriculum Preview (Editable)</div>
                <button
                  type="button"
                  onClick={handlePublishAiDraft}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Publish Course to Catalog
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="md:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">Course Title</label>
                  <input
                    value={aiDraft.title}
                    onChange={(e) => setAiDraft({ ...aiDraft, title: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200/80 bg-white/90 rounded-lg font-medium"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Lead Trainer</label>
                  <input
                    value={draftTrainer}
                    onChange={(e) => setDraftTrainer(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200/80 bg-white/90 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Batch Seats</label>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={aiDraft.recommendedSeats}
                    onChange={(e) =>
                      setAiDraft({ ...aiDraft, recommendedSeats: Math.max(1, Number(e.target.value) || 20) })
                    }
                    className="w-full px-3 py-2 border border-slate-200/80 bg-white/90 rounded-lg font-mono"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">Syllabus Overview</label>
                  <textarea
                    rows={2}
                    value={aiDraft.syllabus}
                    onChange={(e) => setAiDraft({ ...aiDraft, syllabus: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200/80 bg-white/90 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={draftStartDate}
                    onChange={(e) => setDraftStartDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200/80 bg-white/90 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={draftEndDate}
                    onChange={(e) => setDraftEndDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200/80 bg-white/90 rounded-lg font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 space-y-3">
                  <div className="font-semibold text-slate-700">Structured Training Modules ({aiDraft.modules.length})</div>
                  <div className="space-y-2.5">
                    {aiDraft.modules.map((mod) => (
                      <div key={mod.moduleNo} className="p-3.5 rounded-xl bg-white/75 border border-white/90 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            Module {mod.moduleNo}: {mod.title}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 shrink-0">
                            <Clock className="w-3 h-3" />
                            {mod.durationMinutes} min
                          </span>
                        </div>
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                          {mod.keyObjectives.map((obj) => (
                            <li key={obj}>{obj}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="font-semibold text-slate-700">Practical Competency Sign-off Checklist</div>
                  <div className="p-4 rounded-xl bg-white/75 border border-white/90 space-y-2">
                    {aiDraft.competencyChecklist.map((chk) => (
                      <div key={chk} className="flex items-start gap-2 text-slate-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{chk}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {showAdd && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <input
            required
            placeholder="Course title (e.g. Life-Support Equipment & Alarm Safety)"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg sm:col-span-2"
          />
          <input
            placeholder="Trainer Name"
            value={form.trainer}
            onChange={(e) => setForm({ ...form, trainer: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg"
          />
          <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
            Publish Course
          </button>
        </form>
      )}

      {state.courses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-900">No training courses created yet</p>
          <p className="text-xs text-slate-500">
            Use the <strong>AI Course Builder</strong> to generate a complete biomedical curriculum or click{' '}
            <strong>Create Course</strong> to add one manually.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {state.courses.map((c) => {
            const hasRichCurriculum = Boolean(c.modules?.length || c.competencyChecklist?.length);
            const isExpanded = expandedCourseId === c.id;
            return (
              <div
                key={c.id}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4 text-xs"
              >
                <div className="space-y-2">
                  <div className="text-slate-500">
                    {c.category} · {c.level} · {c.mode} · {c.modulesCount} modules
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{c.title}</h3>
                  <p className="text-slate-600 leading-relaxed">{c.syllabus}</p>
                </div>

                {hasRichCurriculum && isExpanded && (
                  <div className="pt-3 border-t border-slate-200/70 space-y-3">
                    {c.modules && c.modules.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="font-semibold text-slate-800">Curriculum Modules</div>
                        {c.modules.map((m) => (
                          <div key={m.moduleNo} className="text-slate-600 flex items-center justify-between gap-2">
                            <span className="truncate">
                              {m.moduleNo}. {m.title}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500 shrink-0">{m.durationMinutes}m</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {c.competencyChecklist && c.competencyChecklist.length > 0 && (
                      <div className="space-y-1">
                        <div className="font-semibold text-slate-800">Competency Checkpoints</div>
                        {c.competencyChecklist.map((chk) => (
                          <div key={chk} className="flex items-start gap-1.5 text-slate-600">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{chk}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200/70 space-y-2 text-slate-600">
                  <div className="flex items-center justify-between gap-2">
                    <span>Trainer: {c.trainer}</span>
                    {hasRichCurriculum && (
                      <button
                        type="button"
                        onClick={() => setExpandedCourseId(isExpanded ? null : c.id)}
                        className="inline-flex items-center gap-1 font-semibold text-[#0B7CB8] hover:underline cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            Hide Details <ChevronUp className="w-3.5 h-3.5" />
                          </>
                        ) : (
                          <>
                            View Syllabus <ChevronDown className="w-3.5 h-3.5" />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                  <div className="font-mono">
                    {c.startDate} to {c.endDate} · {c.enrolled}/{c.seats} seats
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const StaffTrainingLogView: React.FC = () => {
  const { state, addStaffTraining } = useCmms();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    staffName: '',
    empId: '',
    designation: 'Registered Nurse' as StaffTrainingRecord['designation'],
    department: '',
    equipmentCategory: '',
    courseTitle: state.courses[0]?.title ?? 'Equipment Operational Safety & NABH Compliance',
    competencyScore: 95,
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.staffName.trim() || !form.empId.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const validUntil = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
    addStaffTraining({
      ...form,
      department: form.department.trim() || 'Clinical Unit',
      equipmentCategory: form.equipmentCategory.trim() || 'Critical Care Equipment',
      completedDate: today,
      validUntil,
      certified: form.competencyScore >= 80,
    });
    setShowAdd(false);
    setForm((f) => ({ ...f, staffName: '', empId: '', equipmentCategory: '' }));
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">Clinical Staff Operational Competency &amp; Equipment Certification Records</p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Training &amp; Certification</h2>
        </div>
        <button
          onClick={() => setShowAdd((s) => !s)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Log Staff Certification
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
          <input
            required
            placeholder="Staff Name"
            value={form.staffName}
            onChange={(e) => setForm({ ...form, staffName: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg"
          />
          <input
            required
            placeholder="Emp / Reg ID"
            value={form.empId}
            onChange={(e) => setForm({ ...form, empId: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg font-mono"
          />
          <input
            required
            placeholder="Equipment / Model (e.g. Defibrillator, Ventilator)"
            value={form.equipmentCategory}
            onChange={(e) => setForm({ ...form, equipmentCategory: e.target.value })}
            className="px-3 py-2 border border-slate-200 rounded-lg"
          />
          <button type="submit" className="px-4 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
            Save Training Record
          </button>
        </form>
      )}

      {state.staffTrainings.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No staff competency certifications logged yet.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-3.5 px-5 font-semibold">Staff & Reg/Emp ID</th>
                  <th className="py-3.5 px-5 font-semibold">Designation & Dept</th>
                  <th className="py-3.5 px-5 font-semibold">Linked Equipment</th>
                  <th className="py-3.5 px-5 font-semibold">Course</th>
                  <th className="py-3.5 px-5 font-semibold">Score</th>
                  <th className="py-3.5 px-5 font-semibold">Valid Until</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {state.staffTrainings.map((st) => (
                  <tr key={st.id}>
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-slate-900">{st.staffName}</div>
                      <div className="font-mono text-slate-500">{st.empId}</div>
                    </td>
                    <td className="py-3.5 px-5">
                      <div>{st.designation}</div>
                      <div className="text-slate-500">{st.department}</div>
                    </td>
                    <td className="py-3.5 px-5 font-semibold text-sky-800">{st.equipmentCategory}</td>
                    <td className="py-3.5 px-5 text-slate-700">{st.courseTitle}</td>
                    <td className="py-3.5 px-5 font-mono tabular-nums font-semibold text-emerald-700">{st.competencyScore}%</td>
                    <td className="py-3.5 px-5 font-mono">{st.validUntil}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export const HelpDocsView: React.FC = () => {
  const { state, setActiveModule, overallReadinessPct, cloudStatus } = useCmms();
  const [section, setSection] = useState<'overview' | 'architecture' | 'modules' | 'roles' | 'support'>('overview');

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            SunMedX Biomedical Services User Manual, Cloud Architecture &amp; Compliance Documentation
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Help &amp; Docs</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={() => setActiveModule('equipmentsop')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#0B7CB8]" />
            Open Equipment SOP Library
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print User Manual
          </button>
        </div>
      </div>

      <SegmentedTabs
        value={section}
        onChange={setSection}
        options={[
          { id: 'overview', label: 'Biomedical Overview' },
          { id: 'architecture', label: 'Cloud Architecture & BME Pain Points' },
          { id: 'modules', label: 'Module User Guide' },
          { id: 'roles', label: 'Roles & Workflows' },
          { id: 'support', label: 'User Support & Help' },
        ]}
      />

      {section === 'overview' && (
        <div className="space-y-6">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-xs text-slate-700 leading-relaxed">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookOpen className="w-4 h-4 text-[#0B7CB8]" />
              About SunMedX Biomedical Services
            </div>
            <p>
              SunMedX is a hospital-wide Biomedical Engineering Computerized Maintenance Management System (CMMS) built
              to unify medical asset lifecycle management, preventive maintenance, NABL-traceable calibration,
              electrical safety verification, clinical competency tracking, and equipment ROI intelligence across all
              clinical departments.
            </p>
            <p>
              Whether managing critical care ventilators, multiparameter monitors, defibrillators, infusion pumps,
              anesthesia workstations, hemodialysis systems, imaging equipment, or OT infrastructure, every asset
              receives a unified digital <strong>Equipment History Card (EHC)</strong> linking maintenance, calibration,
              breakdowns, safety tests, and vendor visits in one audit-ready record.
            </p>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-xs">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="font-semibold text-slate-900">1. Lifecycle Asset Traceability</div>
              <p className="text-slate-600 leading-relaxed">
                Track serial numbers, CDSCO device registrations, installation dates, AMC/CMC contracts, and quarantine
                tags from procurement commissioning (IQ/OQ/PQ) through decommissioning.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="font-semibold text-slate-900">2. Clinical &amp; Electrical Safety</div>
              <p className="text-slate-600 leading-relaxed">
                Enforce pre-use shift checklists, IS/IEC 60601-1 earth continuity and leakage testing in Safety Measures,
                and immediate clinical hold tagging when any unit fails safety thresholds.
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <div className="font-semibold text-slate-900">3. Intelligence &amp; Deliverables</div>
              <p className="text-slate-600 leading-relaxed">
                Identify upcoming component wear via AI Predictive Insights, measure MTBF/MTTR in KPI &amp; Targets, and
                export monthly utilization deliverables and audit packs for management reviews.
              </p>
            </div>
          </div>
        </div>
      )}

      {section === 'architecture' && (
        <div className="space-y-6 text-xs">
          {/* Why Cloud Over Browser-Based */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-slate-700 leading-relaxed">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Cloud className="w-4 h-4 text-[#0B7CB8]" />
                SunMedX — Cloud Architecture &amp; BME Pain Points
              </div>
              <span className="font-mono text-[11px] text-slate-500">
                Active Stack: {state.cloudConfig.provider.toUpperCase()} · {state.cloudConfig.residencyRegion}
              </span>
            </div>
            <p className="font-medium text-slate-800">
              Why cloud over browser-based is not a preference — it is a structural consequence of what SunMedX needs
              to do.
            </p>
            <p>
              A browser-based tool talking to a local hospital LAN server worked in 2005, when IT teams owned the
              server and data never left the building. However, every capability that makes a clinical-grade CMMS
              defensible — 24/7 predictive IoT risk scoring, mandatory server-enforced CAPA closure, sandboxed external
              NABL vendor portals, unified multi-site dashboards, and tamper-evident SHA-256 audit trails — requires
              persistent server-side compute and a centralized database reachable simultaneously by authorized clinicians,
              field engineers, and calibration labs.
            </p>
          </section>

          {/* Three Real BME Pain Points Solved */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-slate-900 font-bold">
                <Cpu className="w-4 h-4 text-[#0B7CB8] shrink-0" />
                1. Predictive Clinical Safety
              </div>
              <p className="text-slate-600 leading-relaxed">
                <strong>Pain Point:</strong> Reactive 2 AM ventilator failures caused by bearings vibrating abnormally
                for weeks while calendar-based CMMS tools sit blind between PM dates.
              </p>
              <p className="text-slate-700 leading-relaxed">
                <strong>Cloud Solution:</strong> Persistent edge compute ingests IoT vibration RMS, thermal telemetry,
                run hours, and failure history into a 0–100 continuous risk score — surfacing deteriorating devices days
                before clinical alarms trigger.
              </p>
            </article>

            <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-slate-900 font-bold">
                <Lock className="w-4 h-4 text-[#0B7CB8] shrink-0" />
                2. Enforced CAPA Accountability Loop
              </div>
              <p className="text-slate-600 leading-relaxed">
                <strong>Pain Point:</strong> Legacy CMMS tools allow Life Support work orders to close with a one-line
                note (&ldquo;repaired and tested&rdquo;), creating NABH/JCI findings and repeat failures.
              </p>
              <p className="text-slate-700 leading-relaxed">
                <strong>Cloud Solution:</strong> Server-side work order closure checks block completion on critical
                devices until a structured 5-Whys RCA, corrective action, and 30-day Effectiveness Verification date are
                recorded — impossible to bypass from the browser console.
              </p>
            </article>

            <article className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-slate-900 font-bold">
                <ShieldCheck className="w-4 h-4 text-[#0B7CB8] shrink-0" />
                3. Continuous Survey Readiness
              </div>
              <p className="text-slate-600 leading-relaxed">
                <strong>Pain Point:</strong> Two-week pre-audit scrambles compiling missing calibration stickers,
                unsigned checklists, and unverified vendor logs.
              </p>
              <p className="text-slate-700 leading-relaxed">
                <strong>Cloud Solution:</strong> Live clause-mapped scoring across NABH 2023, JCI FMS, TJC, IEC 60601-1,
                and 21 CFR Part 11 (currently <span className="font-mono font-bold text-slate-900">{overallReadinessPct}%</span>)
                paired with a hash-chained immutable audit ledger and one-click Compliance Binder export.
              </p>
            </article>
          </div>

          {/* Browser-Based vs Cloud-Based Comparison Matrix */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Browser-Based (LAN) vs. Cloud-Based SaaS Architecture
              </h3>
              <p className="text-slate-500 mt-0.5">
                Structural comparison across reliability, tamper-evidence, mobility, and external vendor governance
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-5 font-semibold whitespace-nowrap">Dimension</th>
                    <th className="py-3 px-5 font-semibold">Browser-Based (LAN)</th>
                    <th className="py-3 px-5 font-semibold">Cloud-Based SaaS (SunMedX)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[
                    [
                      'Data storage',
                      'Local server or machine; backup depends on IT',
                      'Managed cloud database (Firebase Firestore / Cloudflare D1); automated backups, 99.9% uptime SLA',
                    ],
                    [
                      'Multi-site access',
                      'Each site is a separate database; cross-site reporting is manual',
                      'All facilities share one live database; unified site-scoped dashboard',
                    ],
                    [
                      'Software updates',
                      'Manual IT rollout; weeks of change-ticket delays',
                      'Instant server-side updates; every clinical unit on the latest version',
                    ],
                    [
                      'Audit trail integrity',
                      'Local records can be altered or deleted by LAN DB admins',
                      'Server-side, immutable SHA-256 hash chain; tamper-evident for NABH, JCI & FDA 21 CFR Part 11',
                    ],
                    [
                      'Mobile & field access',
                      'Desktop-bound; technicians carry paper to the ward',
                      'Mobile-ready PWA; QR Point-of-Work scan & Web Speech voice fault capture at bedside',
                    ],
                    [
                      'Offline resilience',
                      'Full offline on the hospital LAN only',
                      'PWA service worker caches active workspace & queues updates in MRI/basement zones until reconnect',
                    ],
                    [
                      'Security & Identity',
                      'Perimeter-only; stolen laptop = full database exposure',
                      'Zero Trust (Cloudflare Access + Firebase Auth), encrypted at rest & in transit, instant revocation',
                    ],
                    [
                      'Vendor & lab access',
                      'No external access; certificates emailed & manually uploaded',
                      'Sandboxed vendor portal; NABL labs upload certificates directly for BME verification into EHC',
                    ],
                    [
                      'AI & IoT features',
                      'No persistent compute layer; inference stops when tabs close',
                      '24/7 continuous sensor pipeline & predictive risk-scoring engine in cloud/edge workers',
                    ],
                    [
                      'Cost model',
                      'High upfront licence + hidden IT server & maintenance capex',
                      'Predictable per-user SaaS subscription; zero local server capex',
                    ],
                  ].map(([dim, lan, cloud]) => (
                    <tr key={dim}>
                      <td className="py-3 px-5 font-semibold text-slate-900 whitespace-nowrap">{dim}</td>
                      <td className="py-3 px-5 text-slate-500">{lan}</td>
                      <td className="py-3 px-5 text-slate-800">{cloud}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Three Deployment Modes & DPDP 2023 + PWA */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Three Deployment Modes &amp; India DPDP Act 2023 Compliance
              </h3>
              <span className="font-mono text-[11px] text-[#0B7CB8] font-semibold">
                Mode Active: {state.cloudConfig.deploymentMode.replace('_', ' ').toUpperCase()}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-900">Mode 1 — Public SaaS (Multi-Tenant)</div>
                <p className="text-slate-600 leading-relaxed">
                  Shared cloud with strict organization isolation, lowest cost, and fastest rollout. Hosted in{' '}
                  <strong>India (Mumbai / Pune)</strong> regions to satisfy <strong>DPDP Act 2023</strong> residency
                  alongside HIPAA, ISO 27001, and SOC 2 alignment.
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-900">Mode 2 — Private Cloud (Single-Tenant)</div>
                <p className="text-slate-600 leading-relaxed">
                  Dedicated deployment inside the hospital group&apos;s own AWS, Azure,{' '}
                  <strong>NIC Cloud, or Meghraj</strong> boundary. SunMedX manages the application layer while data
                  never crosses institutional cloud boundaries.
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-900">Mode 3 — On-Premises (Containerized)</div>
                <p className="text-slate-600 leading-relaxed">
                  Packaged as Docker/Kubernetes containers on hospital physical data centres with zero external network
                  dependency — ideal for defence, military, and government medical facilities.
                </p>
              </div>
            </div>
            <div className="p-4 rounded-lg bg-sky-50/70 border border-sky-200 text-slate-700 leading-relaxed flex items-start gap-3">
              <WifiOff className="w-4 h-4 text-[#0B7CB8] shrink-0 mt-0.5" />
              <div>
                <strong>Offline Resilience Across All Three Modes:</strong> The PWA service worker caches static
                clinical screens and queues checklists, IoT telemetry, and CAPA closures inside RF-shielded MRI bays
                or basements — automatically flushing changes on reconnect. Configure your active database provider (
                <strong>Firebase Firestore</strong> or <strong>Cloudflare D1/KV/R2</strong>) and Zero Trust settings in{' '}
                <button
                  type="button"
                  onClick={() => setActiveModule('settings')}
                  className="font-semibold text-[#0B7CB8] underline cursor-pointer"
                >
                  Settings → Cloud DB &amp; Zero Trust
                </button>
                .
                {cloudStatus && (
                  <span className="block mt-1 font-mono text-[11px] text-slate-500">
                    Runtime: {cloudStatus.runtime} · Firebase: {cloudStatus.firebaseConfigured ? 'Ready' : 'Pending'} ·
                    CF D1/KV/R2: {cloudStatus.cloudflareD1Configured ? 'D1' : 'API'}/
                    {cloudStatus.cloudflareKvConfigured ? 'KV' : '-'}/{cloudStatus.cloudflareR2Configured ? 'R2' : '-'}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Live Verification & Deployment Readiness Checklist */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Verification &amp; Deployment Readiness Checklist
              </h3>
              <span className="font-mono text-[11px] text-slate-500">Live Telemetry</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  label: 'Primary Database & Auth',
                  ok: Boolean(cloudStatus?.firebaseConfigured || cloudStatus?.cloudflareD1Configured),
                  detail:
                    state.cloudConfig.provider === 'firebase'
                      ? `Firebase Firestore (${cloudStatus?.firebaseConfigured ? 'Ready' : 'Configured'})`
                      : `Cloudflare D1 (${cloudStatus?.cloudflareD1Configured ? 'Bound' : 'API Mode'})`,
                },
                {
                  label: 'Zero Trust Identity',
                  ok: true,
                  detail: cloudStatus?.cloudflareAccessConfigured
                    ? 'CF Access JWKS + Firebase RS256 Active'
                    : 'Firebase RS256 + Session Fallback Active',
                },
                {
                  label: 'DPDP 2023 Residency',
                  ok: Boolean(state.cloudConfig.dpdpActCompliant),
                  detail: `${state.cloudConfig.residencyRegion} · ${state.cloudConfig.deploymentMode.replace('_', ' ')}`,
                },
                {
                  label: 'PWA Offline Queue',
                  ok: state.offlineQueue.length === 0,
                  detail:
                    state.offlineQueue.length === 0
                      ? 'Synced · 0 pending mutations'
                      : `${state.offlineQueue.length} offline mutation(s) queued`,
                },
              ].map((chk) => (
                <div key={chk.label} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{chk.label}</span>
                    <CheckCircle2 className={`w-4 h-4 shrink-0 ${chk.ok ? 'text-emerald-600' : 'text-amber-600'}`} />
                  </div>
                  <div className="text-[11px] text-slate-600 font-mono">{chk.detail}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {section === 'modules' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden text-xs">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">Application Module Reference</h3>
            <p className="text-slate-500 mt-0.5">Quick reference for daily hospital biomedical operations</p>
          </div>
          <div className="divide-y divide-slate-100">
            {[
              {
                group: 'Assets',
                title: 'Asset Master & Service Hub',
                detail:
                  'Register equipment, inspect consolidated Equipment History Cards (EHC), log daily pre-use clinical checklists, and record weekly Unit In-charge countersignatures.',
              },
              {
                group: 'Maintenance',
                title: 'Complaint Logger, PPM Program, Calibration & Performance, Safety Measures',
                detail:
                  'Log corrective breakdowns with downtime & RCA (automatic RCA prompts for >2 repeat failures), schedule PPM cycles targeting ≥95% completion, verify NABL calibration stickers, and issue IS/IEC 60601-1 electrical safety certificates.',
              },
              {
                group: 'Commerce & Finance',
                title: 'Procurement Hub, New Purchase, Supply Chain, Budget Planner, KPI & Targets',
                detail:
                  'Manage spare/equipment requisitions, track IQ/OQ/PQ commissioning, monitor low-stock spares, track CAPEX/OPEX budgets, configure KPI benchmarks, and export KPI scorecards.',
              },
              {
                group: 'Governance',
                title: 'Approvals & Escalation Matrix',
                detail:
                  'Route high-value spares, condemnation proposals, and SLA breaches through BME → Administrator → Management approval tiers with defined escalation timelines.',
              },
              {
                group: 'Intelligence',
                title: 'Predictive Insights, Deliverables - Utility & ROI, Reports & Analysis',
                detail:
                  'Run Gemini AI fleet risk forecasting, analyze monthly equipment uptime & revenue deliverables, and download CSV/printable compliance reports.',
              },
              {
                group: 'Records & People',
                title: 'Record & Docs, NABH Compliance, Training & Courses, Training & Certification',
                detail:
                  'Archive AMC/CMC service visit reports, log QPS incidents/near-misses, track audit preparedness checks, and link staff certifications to specific equipment categories.',
              },
            ].map((row) => (
              <div key={row.title} className="p-5 grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="font-semibold text-[#0B7CB8] uppercase tracking-wider text-[11px]">{row.group}</div>
                <div className="md:col-span-3 space-y-1">
                  <div className="font-semibold text-slate-900">{row.title}</div>
                  <p className="text-slate-600 leading-relaxed">{row.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {section === 'roles' && (
        <div className="space-y-6 text-xs">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-[#0B7CB8]" />
              Role-Based Access Control (RBAC)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-lg space-y-1">
                <div className="font-semibold text-slate-900">Super Admin</div>
                <p className="text-slate-600 leading-relaxed">
                  Full unrestricted access across all modules including Settings, role permission matrix, JSON data
                  backups, and hospital profile configuration.
                </p>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-lg space-y-1">
                <div className="font-semibold text-slate-900">Admin</div>
                <p className="text-slate-600 leading-relaxed">
                  Access to operational dashboards, approvals, budgets, KPI scorecards, deliverables, and governance
                  modules without system settings modification.
                </p>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-lg space-y-1">
                <div className="font-semibold text-slate-900">BME Admin</div>
                <p className="text-slate-600 leading-relaxed">
                  Core technical workflows: Asset Master, PPM Program, Calibration &amp; Performance, Safety Measures,
                  Complaint Logger, Predictive Insights, and Supply Chain spares.
                </p>
              </div>
              <div className="p-4 bg-slate-50 border border-slate-100 rounded-lg space-y-1">
                <div className="font-semibold text-slate-900">Clinical User</div>
                <p className="text-slate-600 leading-relaxed">
                  Streamlined bedside workspace for daily pre-use checklists, breakdown reporting, safety verification
                  status, Equipment SOPs, and competency certifications.
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Recommended First-Time Hospital Setup Sequence</h3>
            <ol className="list-decimal pl-5 space-y-2 text-slate-700 leading-relaxed">
              <li>
                Open <strong>Master Data Centre</strong> to configure Hospital Sites, Clinical Departments (ICU, NICU,
                OT, Dialysis, Radiology), and Qualified OEM/NABL Vendors.
              </li>
              <li>
                Register active medical devices in <strong>Asset Master</strong> (serial numbers, criticality tier,
                operating hours, and calibration due dates).
              </li>
              <li>
                Schedule recurring preventive inspections in <strong>PPM Program</strong> and record baseline
                <strong> Safety Measures</strong> (IS/IEC 60601-1) &amp; <strong>Calibration &amp; Performance</strong> certificates.
              </li>
              <li>
                Have clinical staff log shift checks in <strong>Service Hub</strong> and use <strong>Complaint Logger</strong>{' '}
                whenever faults occur to maintain live MTBF and RCA audit trails.
              </li>
            </ol>
          </div>
        </div>
      )}

      {section === 'support' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">User Support &amp; Operational Help</h3>
            <ul className="space-y-2.5 text-slate-700 leading-relaxed">
              <li>
                <strong>Bedside Operating Protocols:</strong> Open the <strong>Equipment SOP Library</strong> in Records
                for version-controlled pre-use checklists, alarm escalation actions, and IS/IEC sanitization steps.
              </li>
              <li>
                <strong>Urgent Equipment Downtime:</strong> Log critical faults immediately in{' '}
                <strong>Complaint Logger</strong>—unresolved life-support breakdowns automatically tag the unit as{' '}
                <em>Under Repair</em> and surface in the <strong>Escalation Matrix</strong>.
              </li>
              <li>
                <strong>Printable Audit Cards:</strong> Click any Asset Tag anywhere in the workspace to open its
                printable <strong>Equipment History Card (EHC)</strong>.
              </li>
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Record Archival &amp; Data Portability</h3>
            <ul className="space-y-2.5 text-slate-700 leading-relaxed">
              <li>
                <strong>JSON Workspace Backup:</strong> Navigate to <strong>Settings → Export JSON Backup</strong>{' '}
                regularly to archive a complete snapshot of assets, checklists, calibration certificates, and safety
                records.
              </li>
              <li>
                <strong>CSV Compliance Extracts:</strong> Generate spreadsheet-ready CSV reports directly from{' '}
                <strong>Safety Measures</strong>, <strong>KPI &amp; Targets</strong>,{' '}
                <strong>Deliverables - Utility &amp; ROI</strong>, and <strong>Reports &amp; Analysis</strong>.
              </li>
              <li>
                <strong>Retention Benchmarks:</strong> PPM &amp; Breakdown logs (3 yrs), Daily Checklists (3 yrs),
                Incident Reports (5 yrs), Calibration &amp; EHC (Equipment Life + 3 yrs).
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};

export const MasterDataHubView: React.FC = () => {
  const { state, addSite, addDepartment, addVendor } = useCmms();
  const [siteName, setSiteName] = useState('');
  const [deptName, setDeptName] = useState('');
  const [inCharge, setInCharge] = useState('');
  const [vendorName, setVendorName] = useState('');
  const [isoCert, setIsoCert] = useState('');

  const handleAddSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteName.trim()) return;
    addSite({ name: siteName.trim(), city: 'India', nabhStatus: 'NABH Active' });
    setSiteName('');
  };

  const handleAddDept = (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName.trim()) return;
    addDepartment({
      name: deptName.trim(),
      site: state.sites[0]?.name ?? 'Main Hospital',
      inChargeName: inCharge.trim() || 'Unit In-charge',
      phone: '',
      email: '',
    });
    setDeptName('');
    setInCharge('');
  };

  const handleAddVendor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName.trim()) return;
    addVendor({
      name: vendorName.trim(),
      contactPerson: 'Service Desk',
      phone: '',
      email: '',
      isoCert: isoCert.trim() || 'ISO 13485:2016',
      cdscoAuth: 'Verified',
      specialty: 'Biomedical Equipment & Calibration',
    });
    setVendorName('');
    setIsoCert('');
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs text-slate-500">Hospital Sites, Departments &amp; Qualified ISO / CDSCO Vendors</p>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Master Data Centre</h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h3 className="text-sm font-semibold text-slate-900">Hospital Sites & Departments</h3>
          <form onSubmit={handleAddSite} className="flex gap-2 text-xs">
            <input
              required
              placeholder="Hospital Site / Tower Name"
              value={siteName}
              onChange={(e) => setSiteName(e.target.value)}
              className="flex-1 px-3 py-2 border border-slate-200 rounded-lg"
            />
            <button type="submit" className="px-3.5 py-2 bg-slate-900 text-white font-semibold rounded-lg">
              Add Site
            </button>
          </form>

          <form onSubmit={handleAddDept} className="flex gap-2 text-xs">
            <input
              required
              placeholder="Department (e.g. MICU, OT, Radiology, NICU)"
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              className="flex-1 px-3 py-2 border border-slate-200 rounded-lg"
            />
            <input
              placeholder="Unit In-charge"
              value={inCharge}
              onChange={(e) => setInCharge(e.target.value)}
              className="flex-1 px-3 py-2 border border-slate-200 rounded-lg"
            />
            <button type="submit" className="px-3.5 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
              Add Dept
            </button>
          </form>

          {state.departments.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No departments configured yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {state.departments.map((d) => (
                <div key={d.id} className="py-3 flex items-center justify-between">
                  <div>
                    <div className="font-semibold text-slate-900">{d.name}</div>
                    <div className="text-slate-500">{d.inChargeName}</div>
                  </div>
                  <div className="text-slate-500">{d.site}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <h3 className="text-sm font-semibold text-slate-900">Qualified OEM & NABL Vendors</h3>
          <form onSubmit={handleAddVendor} className="flex gap-2 text-xs">
            <input
              required
              placeholder="Vendor / OEM Name"
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              className="flex-1 px-3 py-2 border border-slate-200 rounded-lg"
            />
            <input
              placeholder="ISO Cert (e.g. ISO 13485)"
              value={isoCert}
              onChange={(e) => setIsoCert(e.target.value)}
              className="w-40 px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
            <button type="submit" className="px-3.5 py-2 bg-[#0B7CB8] text-white font-semibold rounded-lg">
              Add Vendor
            </button>
          </form>

          {state.vendors.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No vendors registered yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-xs">
              {state.vendors.map((v) => (
                <div key={v.id} className="py-3">
                  <div className="font-semibold text-slate-900">{v.name}</div>
                  <div className="text-slate-600 font-mono">{v.isoCert} · {v.cdscoAuth}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

interface BrevoSenderItem {
  id: number;
  name: string;
  email: string;
  active: boolean;
}

const BRAND_ACCENT_PRESETS = [
  { label: 'Clinical Blue', color: '#0B7CB8' },
  { label: 'Surgical Teal', color: '#0F766E' },
  { label: 'Cobalt Med', color: '#1D4ED8' },
  { label: 'Slate Navy', color: '#334155' },
  { label: 'Bio Emerald', color: '#059669' },
];

export const SettingsRbacView: React.FC = () => {
  const {
    state,
    authToken,
    currentUser,
    firebaseConnected,
    firebaseUserEmail,
    cloudStatus,
    refreshCloudStatus,
    setHospitalName,
    toggleRoleModule,
    updateBrevoConfig,
    updateBrandConfig,
    updateCloudConfig,
    syncWorkspaceToCloud,
    pullWorkspaceFromCloud,
    flushOfflineQueue,
    addMarketingContact,
    removeMarketingContact,
    toggleContactSubscribed,
    addEmailCampaign,
    exportJsonBackup,
    importJsonBackup,
    loadDemoData,
    clearAllData,
  } = useCmms();

  const [settingsTab, setSettingsTab] = useState<'cloud' | 'brand' | 'brevo' | 'rbac'>('cloud');
  const [importStatus, setImportStatus] = useState<string>('');
  const [cloudActionMsg, setCloudActionMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);

  const handleCloudSync = async () => {
    setCloudBusy(true);
    setCloudActionMsg(null);
    const res = await syncWorkspaceToCloud();
    setCloudActionMsg({ ok: res.ok, text: res.message });
    setCloudBusy(false);
  };

  const handleCloudPull = async () => {
    setCloudBusy(true);
    setCloudActionMsg(null);
    const res = await pullWorkspaceFromCloud();
    setCloudActionMsg({ ok: res.ok, text: res.message });
    setCloudBusy(false);
  };

  const handleFlushQueue = async () => {
    setCloudBusy(true);
    const res = await flushOfflineQueue();
    setCloudActionMsg({
      ok: true,
      text: `Offline queue flushed: ${res.synced} synced, ${res.remaining} remaining.`,
    });
    setCloudBusy(false);
  };

  // 1. Brand Setup Wizard state (grounded in Brand Brief like screenshot)
  const [brandStep, setBrandStep] = useState<1 | 2 | 3>(1);
  const [brandDraft, setBrandDraft] = useState(state.brandConfig);
  const [brandSavedBanner, setBrandSavedBanner] = useState('');
  const [logoUploadError, setLogoUploadError] = useState('');

  useEffect(() => {
    setBrandDraft(state.brandConfig);
  }, [state.brandConfig]);

  const handleSaveBrand = (markCompleted = false) => {
    const cleanName = brandDraft.brandName.trim() || 'SunMedX';
    const nextConfig = {
      ...brandDraft,
      brandName: cleanName,
      brandSubtitle: brandDraft.brandSubtitle.trim() || 'Biomedical Services & Digital Solutions',
      footerText: brandDraft.footerText.trim() || `© 2026 ${cleanName}`,
      wizardCompleted: markCompleted ? true : brandDraft.wizardCompleted,
    };
    updateBrandConfig(nextConfig);
    setBrandSavedBanner(
      nextConfig.brandMode === 'whitelabel'
        ? `White-label brand "${cleanName}" saved and applied across the portal.`
        : `SunMedX provider brand configuration saved persistently.`
    );
    setTimeout(() => setBrandSavedBanner(''), 4000);
  };

  const handleResetToSunMedX = () => {
    const resetConfig = {
      ...INITIAL_CMMS_STATE.brandConfig,
      superAdminDisplayName: brandDraft.superAdminDisplayName,
      supportEmail: brandDraft.supportEmail,
      wizardCompleted: brandDraft.wizardCompleted,
    };
    setBrandDraft(resetConfig);
    updateBrandConfig(resetConfig);
    setBrandSavedBanner('Restored official SunMedX Biomedical Services & Digital Solutions brand.');
    setTimeout(() => setBrandSavedBanner(''), 4000);
  };

  const handleSelectBrandMode = (mode: 'provider' | 'whitelabel') => {
    if (mode === 'provider') {
      setBrandDraft((prev) => ({
        ...prev,
        brandMode: 'provider',
        brandName: prev.brandName.trim() === '' || prev.brandName === 'SunMedX' ? 'SunMedX' : prev.brandName,
        brandSubtitle:
          prev.brandSubtitle.trim() === '' || prev.brandSubtitle === 'Biomedical Services'
            ? 'Biomedical Services & Digital Solutions'
            : prev.brandSubtitle,
      }));
    } else {
      setBrandDraft((prev) => ({
        ...prev,
        brandMode: 'whitelabel',
        brandName: prev.brandName === 'SunMedX' ? '' : prev.brandName,
        brandSubtitle:
          prev.brandSubtitle === 'Biomedical Services & Digital Solutions'
            ? 'Clinical Engineering & Asset Operations'
            : prev.brandSubtitle,
        footerText: prev.footerText === '© 2026 SunMedX Pvt. Ltd.' ? '' : prev.footerText,
      }));
    }
  };

  const handleBrandLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setLogoUploadError('');
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
      setLogoUploadError('Please upload a PNG, JPG, WebP, or SVG logo image.');
      return;
    }
    if (file.size > 512 * 1024) {
      setLogoUploadError('Logo file must be under 512 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setBrandDraft((prev) => ({ ...prev, customLogoDataUrl: dataUrl }));
    };
    reader.readAsDataURL(file);
  };

  // 2. Brevo Email Configuration & Email Marketing Studio state
  const [brevoSubTab, setBrevoSubTab] = useState<'marketing' | 'wizard'>('marketing');
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);
  const [brevoStatusLoading, setBrevoStatusLoading] = useState(false);
  const [serverKeyConfigured, setServerKeyConfigured] = useState<boolean | null>(null);
  const [verifyingBrevo, setVerifyingBrevo] = useState(false);
  const [verifyError, setVerifyError] = useState('');
  const [verifiedAccount, setVerifiedAccount] = useState<{
    accountEmail: string;
    companyName: string;
    planType: string;
    senders: BrevoSenderItem[];
  } | null>(null);

  const [testToEmail, setTestToEmail] = useState(
    state.brevoConfig.defaultRecipientEmail || currentUser?.email || ''
  );
  const [testSubject, setTestSubject] = useState(
    `${state.brandConfig.brandName || 'SunMedX'} — Brevo Alert Verification`
  );
  const [testMessage, setTestMessage] = useState(
    `This test email confirms Brevo transactional email delivery is active for ${state.brandConfig.brandName || 'SunMedX'}.`
  );
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  // Email Marketing Contacts & Campaign Composer state
  const [leadQuery, setLeadQuery] = useState('');
  const [showNewLeadForm, setShowNewLeadForm] = useState(false);
  const [newLead, setNewLead] = useState({ name: '', email: '', interest: 'Biomedical CMMS', organization: '' });
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [campaignGoal, setCampaignGoal] = useState('');
  const [campaignSegment, setCampaignSegment] = useState('All Subscribed Contacts');
  const [campaignDraft, setCampaignDraft] = useState({
    title: '',
    subject: '',
    previewText: '',
    body: '',
  });
  const [previewEmailMode, setPreviewEmailMode] = useState(false);
  const [aiDraftingEmail, setAiDraftingEmail] = useState(false);
  const [campaignError, setCampaignError] = useState('');
  const [campaignSuccess, setCampaignSuccess] = useState('');
  const [sendingCampaign, setSendingCampaign] = useState(false);

  const filteredContacts = useMemo(() => {
    const q = leadQuery.trim().toLowerCase();
    if (!q) return state.marketingContacts;
    return state.marketingContacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.interest.toLowerCase().includes(q) ||
        c.organization.toLowerCase().includes(q)
    );
  }, [state.marketingContacts, leadQuery]);

  const subscribedSelected = useMemo(() => {
    if (selectedContactIds.length > 0) {
      return state.marketingContacts.filter(
        (c) => selectedContactIds.includes(c.id) && c.subscribed
      );
    }
    return filteredContacts.filter((c) => c.subscribed);
  }, [state.marketingContacts, filteredContacts, selectedContactIds]);

  useEffect(() => {
    if (settingsTab !== 'brevo' || !authToken) return;
    let cancelled = false;
    setBrevoStatusLoading(true);
    fetch('/api/brevo/status', {
      headers: { Authorization: `Bearer ${authToken}` },
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          apiKeyConfigured: boolean;
          defaultSenderEmail: string;
          defaultSenderName: string;
        };
      })
      .then((data) => {
        if (cancelled || !data) return;
        setServerKeyConfigured(data.apiKeyConfigured);
        if (!state.brevoConfig.senderEmail && data.defaultSenderEmail) {
          updateBrevoConfig({
            senderEmail: data.defaultSenderEmail,
            senderName: data.defaultSenderName || state.brandConfig.brandName || state.brevoConfig.senderName,
          });
        }
      })
      .catch(() => {
        if (!cancelled) setServerKeyConfigured(null);
      })
      .finally(() => {
        if (!cancelled) setBrevoStatusLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [settingsTab, authToken]);

  const handleVerifyBrevo = async () => {
    if (!authToken) {
      setVerifyError('Please sign in through the server workspace to verify Brevo API connectivity.');
      return;
    }
    setVerifyingBrevo(true);
    setVerifyError('');
    try {
      const res = await fetch('/api/brevo/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = (await res.json()) as {
        verified?: boolean;
        accountEmail?: string;
        companyName?: string;
        planType?: string;
        senders?: BrevoSenderItem[];
        error?: string;
      };
      if (!res.ok) {
        setVerifyError(data.error || 'Unable to verify Brevo connection.');
        setVerifiedAccount(null);
        return;
      }
      setServerKeyConfigured(true);
      const senders = data.senders || [];
      setVerifiedAccount({
        accountEmail: data.accountEmail || '',
        companyName: data.companyName || '',
        planType: data.planType || 'Standard',
        senders,
      });
      const activeSender = senders.find((s) => s.active) || senders[0];
      updateBrevoConfig({
        lastVerifiedAt: new Date().toISOString(),
        ...(activeSender && !state.brevoConfig.senderEmail
          ? { senderEmail: activeSender.email, senderName: activeSender.name || state.brevoConfig.senderName }
          : {}),
      });
    } catch {
      setVerifyError('Network error while checking Brevo API connectivity.');
    } finally {
      setVerifyingBrevo(false);
    }
  };

  const handleSendTestEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      setTestResult({ ok: false, message: 'Server authentication session is required to dispatch email via Brevo.' });
      return;
    }
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/brevo/send-test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          senderName: state.brevoConfig.senderName,
          senderEmail: state.brevoConfig.senderEmail,
          replyToEmail: state.brevoConfig.replyToEmail,
          toEmail: testToEmail,
          subject: testSubject,
          message: testMessage,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; messageId?: string; sentAt?: string; error?: string };
      if (!res.ok) {
        setTestResult({ ok: false, message: data.error || 'Brevo test dispatch failed.' });
        return;
      }
      updateBrevoConfig({ lastTestSentAt: data.sentAt || new Date().toISOString() });
      setTestResult({
        ok: true,
        message: `Test email sent via Brevo (Message ID: ${data.messageId || 'queued'}).`,
      });
    } catch {
      setTestResult({ ok: false, message: 'Network error while dispatching test email through Brevo.' });
    } finally {
      setSendingTest(false);
    }
  };

  const handleAddLead = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLead.name.trim() || !newLead.email.includes('@')) return;
    addMarketingContact({
      name: newLead.name.trim(),
      email: newLead.email.trim().toLowerCase(),
      interest: newLead.interest.trim() || 'General',
      organization: newLead.organization.trim(),
      subscribed: true,
    });
    setNewLead({ name: '', email: '', interest: 'Biomedical CMMS', organization: '' });
    setShowNewLeadForm(false);
  };

  const handleAiDraftCampaign = async () => {
    if (!authToken) {
      setCampaignError('Server authentication session is required to generate AI email drafts.');
      return;
    }
    if (!campaignGoal.trim()) {
      setCampaignError('Enter a campaign topic or goal before requesting an AI draft.');
      return;
    }
    setAiDraftingEmail(true);
    setCampaignError('');
    setCampaignSuccess('');
    try {
      const res = await fetch('/api/ai-email-draft', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          campaignGoal: campaignGoal.trim(),
          segment: campaignSegment,
          brandBrief: {
            brandName: state.brandConfig.brandName,
            voice: state.brandConfig.voice,
            positioning: state.brandConfig.positioning,
            audience: state.brandConfig.audience,
          },
        }),
      });
      const data = (await res.json()) as {
        title?: string;
        subject?: string;
        previewText?: string;
        body?: string;
        error?: string;
      };
      if (!res.ok) {
        setCampaignError(data.error || 'Unable to generate AI email draft.');
        return;
      }
      setCampaignDraft({
        title: data.title || campaignGoal.trim(),
        subject: data.subject || '',
        previewText: data.previewText || '',
        body: data.body || '',
      });
    } catch {
      setCampaignError('Network error while drafting campaign with AI.');
    } finally {
      setAiDraftingEmail(false);
    }
  };

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setCampaignError('');
    setCampaignSuccess('');
    if (!authToken) {
      setCampaignError('Server authentication session is required to dispatch campaigns via Brevo.');
      return;
    }
    if (subscribedSelected.length === 0) {
      setCampaignError('Add and select at least one subscribed recipient contact first.');
      return;
    }
    setSendingCampaign(true);
    try {
      const res = await fetch('/api/brevo/send-campaign', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          brandName: state.brandConfig.brandName,
          senderName: state.brevoConfig.senderName || state.brandConfig.brandName,
          senderEmail: state.brevoConfig.senderEmail,
          replyToEmail: state.brevoConfig.replyToEmail || state.brandConfig.supportEmail,
          subject: campaignDraft.subject,
          previewText: campaignDraft.previewText,
          body: campaignDraft.body,
          recipients: subscribedSelected.map((c) => ({ name: c.name, email: c.email })),
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        sentCount?: number;
        failedCount?: number;
        sentAt?: string;
        error?: string;
      };
      if (!res.ok) {
        setCampaignError(data.error || 'Failed to send Brevo campaign.');
        return;
      }
      const sentCount = data.sentCount ?? subscribedSelected.length;
      const failedCount = data.failedCount ?? 0;
      addEmailCampaign({
        title: campaignDraft.title.trim() || campaignDraft.subject.trim(),
        subject: campaignDraft.subject.trim(),
        previewText: campaignDraft.previewText.trim(),
        body: campaignDraft.body,
        segment: campaignSegment,
        recipientCount: sentCount,
        sentAt: data.sentAt || new Date().toISOString(),
        status: failedCount > 0 ? 'Partial' : 'Sent',
      });
      setCampaignSuccess(
        `Campaign dispatched via Brevo to ${sentCount} recipient${sentCount === 1 ? '' : 's'}${
          failedCount > 0 ? ` (${failedCount} failed)` : ''
        }.`
      );
    } catch {
      setCampaignError('Network error while sending campaign via Brevo.');
    } finally {
      setSendingCampaign(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importJsonBackup(String(reader.result || ''));
      setImportStatus(res.message);
    };
    reader.readAsText(file);
  };

  const wizardSteps = [
    { step: 1 as const, label: '1. Brevo API Check' },
    { step: 2 as const, label: '2. Sender Identity' },
    { step: 3 as const, label: '3. Alert Triggers' },
    { step: 4 as const, label: '4. Send Test Email' },
  ];

  const activeBrandName = brandDraft.brandName.trim() || 'SunMedX';

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            White-Label Brand Studio, Email Marketing &amp; Brevo Dispatch, Access Governance &amp; Backups
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Settings &amp; Brand Configuration
          </h2>
        </div>

        <SegmentedTabs
          value={settingsTab}
          onChange={setSettingsTab}
          options={[
            { id: 'cloud', label: 'Cloud DB & Zero Trust', icon: <Cloud className="w-3.5 h-3.5" /> },
            { id: 'brand', label: 'Brand Setup Wizard', icon: <Palette className="w-3.5 h-3.5" /> },
            { id: 'brevo', label: 'Email Marketing & Brevo', icon: <Megaphone className="w-3.5 h-3.5" /> },
            { id: 'rbac', label: 'Access Control & Backup', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

      {/* TAB 0: CLOUD DATABASE & ZERO TRUST SWITCHER */}
      {settingsTab === 'cloud' && (
        <div className="space-y-6 text-xs">
          <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-6 lg:p-8 shadow-xs space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-5">
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl font-bold text-slate-900">
                    Cloud Database, Storage &amp; Zero Trust Architecture
                  </h3>
                </div>
                <p className="text-slate-600">
                  Switch live workspace persistence between provisioned <strong>Firebase Firestore + Auth</strong>,{' '}
                  <strong>Cloudflare Edge (D1 SQLite + KV + R2)</strong>, or <strong>Local Browser</strong> fallback
                  across all three deployment modes.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <PWAInstallButton />
                <button
                  type="button"
                  onClick={() => refreshCloudStatus()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh Bindings
                </button>
              </div>
            </div>

            {cloudActionMsg && (
              <div
                className={`p-3 rounded-lg border font-medium flex items-center gap-2 ${
                  cloudActionMsg.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {cloudActionMsg.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{cloudActionMsg.text}</span>
              </div>
            )}

            {/* Provider Selector Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  {
                    id: 'firebase' as const,
                    title: 'Firebase Firestore & Auth',
                    badge: 'Provisioned Default',
                    icon: <Database className="w-4 h-4 text-[#0B7CB8]" />,
                    desc: 'Cloud Firestore multi-tenant persistence with Google Zero Trust Sign-In and immutable audit log writes.',
                  },
                  {
                    id: 'cloudflare' as const,
                    title: 'Cloudflare D1 + KV + R2',
                    badge: 'Edge SQLite Stack',
                    icon: <Server className="w-4 h-4 text-[#0B7CB8]" />,
                    desc: 'Edge Worker API backed by Cloudflare D1 relational SQLite, KV risk cache, R2 calibration bucket, and Cloudflare Access.',
                  },
                  {
                    id: 'local' as const,
                    title: 'Local Browser Fallback',
                    badge: 'Single-Device Cache',
                    icon: <HardDrive className="w-4 h-4 text-slate-600" />,
                    desc: 'Operates strictly from browser localStorage when testing offline without remote cloud database writes.',
                  },
                ] as const
              ).map((opt) => {
                const selected = state.cloudConfig.provider === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateCloudConfig({ provider: opt.id })}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      selected
                        ? 'bg-sky-50/85 border-[#0B7CB8] ring-1 ring-[#0B7CB8]'
                        : 'bg-white/75 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-bold text-sm text-slate-900">
                        {opt.icon}
                        {opt.title}
                      </span>
                      {selected && <CheckCircle2 className="w-4 h-4 text-[#0B7CB8] shrink-0" />}
                    </div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 mt-1">
                      {opt.badge}
                    </div>
                    <p className="text-slate-600 mt-2 leading-relaxed">{opt.desc}</p>
                  </button>
                );
              })}
            </div>

            {/* Deployment Mode & DPDP 2023 Residency */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 p-5 rounded-xl bg-slate-50/85 border border-slate-200/80">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Deployment Mode</label>
                <select
                  value={state.cloudConfig.deploymentMode}
                  onChange={(e) =>
                    updateCloudConfig({
                      deploymentMode: e.target.value as CloudArchitectureConfig['deploymentMode'],
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-medium text-slate-900"
                >
                  <option value="public_saas">Mode 1 — Public SaaS (Multi-tenant)</option>
                  <option value="private_cloud">Mode 2 — Private Cloud (Single-tenant)</option>
                  <option value="on_premises">Mode 3 — On-Premises (Containerized)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Zero Trust Policy</label>
                <select
                  value={state.cloudConfig.zeroTrustMode}
                  onChange={(e) =>
                    updateCloudConfig({
                      zeroTrustMode: e.target.value as CloudArchitectureConfig['zeroTrustMode'],
                    })
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-medium text-slate-900"
                >
                  <option value="dual">Dual Zero Trust (CF Access + Firebase Auth)</option>
                  <option value="firebase">Firebase Google Auth Only</option>
                  <option value="cloudflare_access">Cloudflare Access JWT Only</option>
                  <option value="staff_session">Staff Session + Edge Token</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Organization Tenant ID</label>
                <input
                  value={state.cloudConfig.orgId}
                  onChange={(e) => updateCloudConfig({ orgId: e.target.value })}
                  placeholder="sunmedx-default-org"
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">Data Residency Region</label>
                <select
                  value={state.cloudConfig.residencyRegion}
                  onChange={(e) => updateCloudConfig({ residencyRegion: e.target.value })}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg font-medium text-slate-900"
                >
                  <option value="India — Mumbai / Pune (DPDP Act 2023)">India — Mumbai / Pune (DPDP Act 2023)</option>
                  <option value="India — NIC Cloud / Meghraj Sovereign">India — NIC Cloud / Meghraj Sovereign</option>
                  <option value="Hospital On-Premises Data Centre">Hospital On-Premises Data Centre</option>
                </select>
              </div>

              <div className="md:col-span-2 lg:col-span-4 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/70">
                <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={state.cloudConfig.dpdpActCompliant}
                    onChange={(e) => updateCloudConfig({ dpdpActCompliant: e.target.checked })}
                  />
                  <span>
                    Enforce <strong>India DPDP Act 2023</strong> domestic residency &amp; tenant isolation metadata
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleCloudSync}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-60 text-white font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Push Snapshot to Cloud
                  </button>
                  <button
                    type="button"
                    disabled={cloudBusy}
                    onClick={handleCloudPull}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-60 text-slate-800 font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Restore from Cloud
                  </button>
                  {state.offlineQueue.length > 0 && (
                    <button
                      type="button"
                      disabled={cloudBusy}
                      onClick={handleFlushQueue}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Flush Offline Queue ({state.offlineQueue.length})
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Live Binding & Zero Trust Telemetry */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Firebase Firestore</div>
                <div className="font-semibold text-slate-900">
                  {firebaseConnected ? 'Connected' : 'Pending Auth / Offline'}
                </div>
                <div className="text-slate-500 font-mono truncate">
                  {firebaseUserEmail || 'Sign in with Google for Firestore write access'}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cloudflare D1 / KV / R2</div>
                <div className="font-semibold text-slate-900 font-mono">
                  D1:{cloudStatus?.cloudflareD1Configured ? 'ON' : 'BIND'} · KV:
                  {cloudStatus?.cloudflareKvConfigured ? 'ON' : 'BIND'} · R2:
                  {cloudStatus?.cloudflareR2Configured ? 'ON' : 'BIND'}
                </div>
                <div className="text-slate-500">
                  Bindings: <code className="font-mono">DB</code>, <code className="font-mono">RISK_KV</code>,{' '}
                  <code className="font-mono">DOCS_R2</code>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Zero Trust Edge Header</div>
                <div className="font-semibold text-slate-900">
                  {cloudStatus?.cfAccessHeaderDetected
                    ? 'Cloudflare Access Verified'
                    : currentUser?.authProvider === 'firebase'
                      ? 'Firebase Google Zero Trust'
                      : 'Staff Session Active'}
                </div>
                <div className="text-slate-500 font-mono truncate">
                  {cloudStatus?.cfAccessEmail || currentUser?.email || 'No active SSO header'}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-1">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Last Cloud Sync &amp; PWA</div>
                <div className="font-semibold text-slate-900 font-mono">
                  {state.cloudConfig.lastCloudSyncAt
                    ? state.cloudConfig.lastCloudSyncAt.slice(0, 19).replace('T', ' ')
                    : 'Not synced yet'}
                </div>
                <div className="text-slate-500">
                  Offline queue: <strong className="font-mono">{state.offlineQueue.length}</strong> pending item(s)
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 leading-relaxed flex items-start gap-3">
              <Globe className="w-4 h-4 text-[#0B7CB8] shrink-0 mt-0.5" />
              <div>
                <strong>Server-Side Binding Reference:</strong> Cloudflare D1 (<code className="font-mono">DB</code>),
                KV (<code className="font-mono">RISK_KV</code>), R2 (<code className="font-mono">DOCS_R2</code>), and
                Zero Trust audience secrets (<code className="font-mono">CLOUDFLARE_ACCESS_TEAM_DOMAIN</code>,{' '}
                <code className="font-mono">CLOUDFLARE_ACCESS_AUD</code>) are configured exclusively in{' '}
                <code className="font-mono">wrangler.jsonc</code> and server environment Secrets — credentials are never
                stored or requested in browser settings.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: WHITE-LABEL BRAND SETUP WIZARD (Grounded Brand Brief like reference) */}
      {settingsTab === 'brand' && (
        <div className="space-y-6 text-xs">
          <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-6 lg:p-8 shadow-xs space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-5">
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-xl font-bold text-slate-900">The brand brief</h3>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                      brandDraft.brandMode === 'whitelabel'
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-sky-50 text-sky-800 border-sky-200'
                    }`}
                  >
                    {brandDraft.brandMode === 'whitelabel'
                      ? 'White-Label Client Brand'
                      : 'SunMedX Service Provider Brand'}
                  </span>
                </div>
                <p className="text-slate-600">
                  SunMedX is a biomedical services &amp; digital solutions provider brand by default. Switch to{' '}
                  <strong>White-Label Brand</strong> when deploying the portal under another partner or hospital&apos;s own brand identity.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(brandDraft.brandMode === 'whitelabel' ||
                  brandDraft.brandName !== 'SunMedX' ||
                  brandDraft.customLogoDataUrl !== '') && (
                  <button
                    type="button"
                    onClick={handleResetToSunMedX}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset to SunMedX
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSaveBrand(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B7CB8] hover:bg-[#09699C] text-white font-semibold rounded-lg shadow-xs whitespace-nowrap cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Brand
                </button>
              </div>
            </div>

            {brandSavedBanner && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{brandSavedBanner}</span>
              </div>
            )}

            {/* Brand Edition Mode Switcher */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleSelectBrandMode('provider')}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  brandDraft.brandMode === 'provider'
                    ? 'bg-sky-50/80 border-[#0B7CB8] ring-1 ring-[#0B7CB8]'
                    : 'bg-white/70 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900">SunMedX Provider Brand</span>
                  {brandDraft.brandMode === 'provider' && (
                    <CheckCircle2 className="w-4 h-4 text-[#0B7CB8] shrink-0" />
                  )}
                </div>
                <p className="text-slate-600 mt-1 leading-relaxed">
                  Operate under SunMedX&apos;s own flagship brand as a provider of biomedical engineering services and digital solutions.
                </p>
              </button>

              <button
                type="button"
                onClick={() => handleSelectBrandMode('whitelabel')}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  brandDraft.brandMode === 'whitelabel'
                    ? 'bg-amber-50/80 border-amber-500 ring-1 ring-amber-500'
                    : 'bg-white/70 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-slate-900">Create White-Label Brand</span>
                  {brandDraft.brandMode === 'whitelabel' && (
                    <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0" />
                  )}
                </div>
                <p className="text-slate-600 mt-1 leading-relaxed">
                  Rebrand the entire portal, logo, sign-in page, emails, and AI-grounded copy for another partner, client, or hospital brand.
                </p>
              </button>
            </div>

            {/* 3-Step Brand Wizard Navigation */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                {
                  step: 1 as const,
                  label:
                    brandDraft.brandMode === 'whitelabel'
                      ? `1. Who ${brandDraft.brandName.trim() || 'your white-label brand'} is`
                      : `1. Who ${activeBrandName} is`,
                },
                { step: 2 as const, label: '2. Logo & Visual Identity' },
                { step: 3 as const, label: '3. Super Admin & Organization' },
              ].map((s) => (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setBrandStep(s.step)}
                  className={`flex items-center justify-between px-4 py-2.5 rounded-xl border font-semibold transition-all cursor-pointer ${
                    brandStep === s.step
                      ? 'bg-[#0B7CB8] text-white border-[#0B7CB8] shadow-xs'
                      : brandStep > s.step
                        ? 'bg-emerald-50/80 text-emerald-900 border-emerald-200'
                        : 'bg-white/80 text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{s.label}</span>
                  {brandStep > s.step && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              ))}
            </div>

            {brandStep === 1 && (
              <div className="p-5 lg:p-6 rounded-xl bg-slate-50/85 border border-slate-200/80 space-y-5">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {brandDraft.brandMode === 'whitelabel'
                      ? `Who ${brandDraft.brandName.trim() || 'your white-label brand'} is`
                      : `Who ${activeBrandName} is`}
                  </h4>
                  <p className="text-slate-500 mt-0.5">
                    Brand, positioning, voice, and the person on the other side.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Brand Name
                    </label>
                    <input
                      value={brandDraft.brandName}
                      onChange={(e) => setBrandDraft((p) => ({ ...p, brandName: e.target.value }))}
                      placeholder={
                        brandDraft.brandMode === 'whitelabel'
                          ? 'Enter client or partner brand name'
                          : 'e.g. SunMedX'
                      }
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Voice
                    </label>
                    <input
                      value={brandDraft.voice}
                      onChange={(e) => setBrandDraft((p) => ({ ...p, voice: e.target.value }))}
                      placeholder="Calm, precise, evidence-led. No hype, no exclamation marks."
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Positioning
                    </label>
                    <textarea
                      rows={3}
                      value={brandDraft.positioning}
                      onChange={(e) => setBrandDraft((p) => ({ ...p, positioning: e.target.value }))}
                      placeholder="Service provider of end-to-end hospital biomedical engineering services, NABL calibration, and digital CMMS solutions."
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Audience
                    </label>
                    <input
                      value={brandDraft.audience}
                      onChange={(e) => setBrandDraft((p) => ({ ...p, audience: e.target.value }))}
                      placeholder="Hospitals, critical care networks, diagnostic centres, and biomedical teams."
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                      Brand Subtitle / Tagline
                    </label>
                    <input
                      value={brandDraft.brandSubtitle}
                      onChange={(e) => setBrandDraft((p) => ({ ...p, brandSubtitle: e.target.value }))}
                      placeholder="Biomedical Services & Digital Solutions"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleSaveBrand(false);
                      setBrandStep(2);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
                  >
                    Next: Logo &amp; Visual Identity
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {brandStep === 2 && (
              <div className="p-5 lg:p-6 rounded-xl bg-slate-50/85 border border-slate-200/80 space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7 space-y-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">Site Logo &amp; Accent Color</h4>
                      <p className="text-slate-500 mt-0.5">
                        Upload your organization logo or provide an HTTPS image URL to replace the default site emblem across the header, sidebar, and sign-in portal.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold rounded-lg cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        Upload Logo (PNG/SVG)
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          onChange={handleBrandLogoUpload}
                          className="hidden"
                        />
                      </label>
                      {brandDraft.customLogoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setBrandDraft((p) => ({ ...p, customLogoDataUrl: '' }))}
                          className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reset Default Emblem
                        </button>
                      )}
                    </div>
                    {logoUploadError && <div className="text-red-700 font-medium">{logoUploadError}</div>}

                    <div>
                      <label className="block font-medium text-slate-700 mb-1.5">Or Logo HTTPS URL</label>
                      <input
                        value={
                          brandDraft.customLogoDataUrl.startsWith('data:')
                            ? ''
                            : brandDraft.customLogoDataUrl
                        }
                        onChange={(e) => setBrandDraft((p) => ({ ...p, customLogoDataUrl: e.target.value }))}
                        placeholder="https://yourdomain.com/logo.png"
                        className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>

                    <div>
                      <div className="font-medium text-slate-700 mb-2">Primary Brand Accent</div>
                      <div className="flex flex-wrap items-center gap-2">
                        {BRAND_ACCENT_PRESETS.map((preset) => (
                          <button
                            key={preset.color}
                            type="button"
                            onClick={() => setBrandDraft((p) => ({ ...p, accentColor: preset.color }))}
                            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border font-medium cursor-pointer ${
                              brandDraft.accentColor === preset.color
                                ? 'border-slate-900 bg-white text-slate-900 ring-1 ring-slate-900'
                                : 'border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-sm shrink-0"
                              style={{ backgroundColor: preset.color }}
                            />
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1.5">Footer Copyright Text</label>
                      <input
                        value={brandDraft.footerText}
                        onChange={(e) => setBrandDraft((p) => ({ ...p, footerText: e.target.value }))}
                        placeholder={`© 2026 ${activeBrandName} Pvt. Ltd.`}
                        className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>

                    {brandDraft.brandMode === 'whitelabel' && (
                      <label className="flex items-start gap-2.5 p-3 rounded-lg bg-white border border-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={brandDraft.showPoweredBySunMedX}
                          onChange={(e) =>
                            setBrandDraft((p) => ({ ...p, showPoweredBySunMedX: e.target.checked }))
                          }
                          className="mt-0.5 rounded border-slate-300 text-[#0B7CB8] focus:ring-[#0B7CB8]"
                        />
                        <div>
                          <div className="font-semibold text-slate-800">
                            Show &ldquo;Powered by SunMedX&rdquo; attribution
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Uncheck to run a 100% pure white-label portal with zero SunMedX footer credit.
                          </div>
                        </div>
                      </label>
                    )}
                  </div>

                  {/* Live White-Label Preview */}
                  <div className="lg:col-span-5 space-y-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Live Sidebar &amp; Header Preview
                    </div>
                    <div className="rounded-xl bg-[#0B1324] text-white p-4 space-y-4 border border-slate-800">
                      <div className="flex items-center gap-3">
                        <BrandLogo
                          className="w-10 h-10"
                          logoUrl={brandDraft.customLogoDataUrl}
                          brandName={activeBrandName}
                          accentColor={brandDraft.accentColor}
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-base truncate">{activeBrandName}</div>
                          <div className="text-slate-400 text-xs truncate">
                            {brandDraft.brandSubtitle || 'Biomedical Services & Digital Solutions'}
                          </div>
                        </div>
                      </div>
                      <div
                        className="px-3 py-2 rounded-lg text-xs font-semibold text-white"
                        style={{ backgroundColor: brandDraft.accentColor || '#0B7CB8' }}
                      >
                        Active Workspace Theme
                      </div>
                      <div className="text-[11px] text-slate-400 border-t border-white/10 pt-2 space-y-0.5">
                        <div>{brandDraft.footerText || `© 2026 ${activeBrandName}`}</div>
                        {brandDraft.brandMode === 'whitelabel' && brandDraft.showPoweredBySunMedX && (
                          <div className="text-[10px] text-slate-500">Powered by SunMedX</div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setBrandStep(1)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleSaveBrand(false);
                      setBrandStep(3);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
                  >
                    Next: Super Admin &amp; Launch
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {brandStep === 3 && (
              <div className="p-5 lg:p-6 rounded-xl bg-slate-50/85 border border-slate-200/80 space-y-5">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Super Admin &amp; Organization Launch</h4>
                  <p className="text-slate-500 mt-0.5">
                    Configure your organization name, primary Super Admin contact, and launch the white-labeled platform.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1.5">Organization / Hospital Name</label>
                    <input
                      value={state.hospitalName}
                      onChange={(e) => setHospitalName(e.target.value)}
                      placeholder="Your Hospital or Biomedical Organization"
                      className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1.5">Super Admin Display Name</label>
                    <input
                      value={brandDraft.superAdminDisplayName}
                      onChange={(e) =>
                        setBrandDraft((p) => ({ ...p, superAdminDisplayName: e.target.value }))
                      }
                      placeholder={currentUser?.name || 'e.g. Rajesh Nair'}
                      className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 mb-1.5">Support / Contact Email</label>
                    <input
                      type="email"
                      value={brandDraft.supportEmail}
                      onChange={(e) => setBrandDraft((p) => ({ ...p, supportEmail: e.target.value }))}
                      placeholder="support@yourbrand.org"
                      className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2">
                  <div className="font-semibold text-slate-900">
                    {brandDraft.brandMode === 'whitelabel'
                      ? 'Ready to launch White-Label Brand'
                      : 'Ready to save SunMedX Provider Brand'}
                  </div>
                  <p className="text-slate-600 leading-relaxed">
                    Edition:{' '}
                    <strong>
                      {brandDraft.brandMode === 'whitelabel'
                        ? 'White-Label Client Brand'
                        : 'SunMedX Biomedical Services & Digital Solutions'}
                    </strong>{' '}
                    · Brand: <strong>{activeBrandName}</strong> (
                    {brandDraft.brandSubtitle || 'Biomedical Services & Digital Solutions'}) · Organization:{' '}
                    <strong>{state.hospitalName}</strong> · AI Email &amp; Curriculum assistants will ground all generated copy in your saved Brand Brief.
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    onClick={() => setBrandStep(2)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveBrand(true)}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#0B7CB8] hover:bg-[#09699C] text-white font-semibold rounded-lg cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Save &amp; Apply Brand
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EMAIL MARKETING STUDIO & BREVO SETUP WIZARD */}
      {settingsTab === 'brevo' && (
        <div className="space-y-6 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs
              value={brevoSubTab}
              onChange={setBrevoSubTab}
              options={[
                { id: 'marketing', label: 'Email Marketing Studio', icon: <Megaphone className="w-3.5 h-3.5" /> },
                { id: 'wizard', label: 'Brevo Setup Wizard', icon: <Mail className="w-3.5 h-3.5" /> },
              ]}
            />
            <span className="px-2.5 py-1 rounded-md bg-sky-50 border border-sky-200 text-sky-800 font-semibold whitespace-nowrap">
              Powered by Brevo v3
            </span>
          </div>

          {/* SUB-TAB A: EMAIL MARKETING STUDIO */}
          {brevoSubTab === 'marketing' && (
            <div className="space-y-6">
              {/* Audience Contacts Bar (Search + New Lead like screenshot) */}
              <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-6 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Users className="w-4 h-4 text-[#0B7CB8]" />
                    Audience &amp; Contacts ({state.marketingContacts.length})
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 flex-1 justify-end max-w-xl">
                    <div className="relative flex-1 min-w-[200px]">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={leadQuery}
                        onChange={(e) => setLeadQuery(e.target.value)}
                        placeholder="Search leads by name, email or interest"
                        className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowNewLeadForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0B7CB8] hover:bg-[#09699C] text-white font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      New lead
                    </button>
                  </div>
                </div>

                {showNewLeadForm && (
                  <form
                    onSubmit={handleAddLead}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
                  >
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Full Name *</label>
                      <input
                        required
                        value={newLead.name}
                        onChange={(e) => setNewLead((p) => ({ ...p, name: e.target.value }))}
                        placeholder="Dr. Kavita Menon"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Email *</label>
                      <input
                        required
                        type="email"
                        value={newLead.email}
                        onChange={(e) => setNewLead((p) => ({ ...p, email: e.target.value }))}
                        placeholder="kavita@hospital.org"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Interest / Segment</label>
                      <input
                        value={newLead.interest}
                        onChange={(e) => setNewLead((p) => ({ ...p, interest: e.target.value }))}
                        placeholder="ICU / Calibration / Training"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Hospital / Org</label>
                      <input
                        value={newLead.organization}
                        onChange={(e) => setNewLead((p) => ({ ...p, organization: e.target.value }))}
                        placeholder="City Care Hospital"
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      Add Contact
                    </button>
                  </form>
                )}

                {filteredContacts.length === 0 ? (
                  <div className="p-6 rounded-xl bg-slate-50/80 border border-slate-200/80 text-center text-slate-500">
                    No marketing contacts yet. Click <strong>New lead</strong> above to add hospital decision-makers or clinical leads.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-slate-200/80 rounded-xl">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <tr>
                          <th className="py-2.5 px-3 w-8">
                            <input
                              type="checkbox"
                              checked={
                                filteredContacts.length > 0 &&
                                filteredContacts.every((c) => selectedContactIds.includes(c.id))
                              }
                              onChange={(e) =>
                                setSelectedContactIds(
                                  e.target.checked ? filteredContacts.map((c) => c.id) : []
                                )
                              }
                              aria-label="Select all contacts"
                            />
                          </th>
                          <th className="py-2.5 px-3 font-semibold">Contact</th>
                          <th className="py-2.5 px-3 font-semibold">Interest / Segment</th>
                          <th className="py-2.5 px-3 font-semibold">Organization</th>
                          <th className="py-2.5 px-3 font-semibold">Status</th>
                          <th className="py-2.5 px-3 text-right font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {filteredContacts.map((c) => {
                          const isChecked = selectedContactIds.includes(c.id);
                          return (
                            <tr key={c.id} className="hover:bg-slate-50/70">
                              <td className="py-2.5 px-3">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() =>
                                    setSelectedContactIds((prev) =>
                                      prev.includes(c.id)
                                        ? prev.filter((id) => id !== c.id)
                                        : [...prev, c.id]
                                    )
                                  }
                                  aria-label={`Select ${c.name}`}
                                />
                              </td>
                              <td className="py-2.5 px-3">
                                <div className="font-semibold text-slate-900">{c.name}</div>
                                <div className="text-slate-500">{c.email}</div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-700">{c.interest}</td>
                              <td className="py-2.5 px-3 text-slate-600">{c.organization || '—'}</td>
                              <td className="py-2.5 px-3">
                                <button
                                  type="button"
                                  onClick={() => toggleContactSubscribed(c.id)}
                                  className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                                    c.subscribed
                                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                                  }`}
                                >
                                  {c.subscribed ? 'Subscribed' : 'Paused'}
                                </button>
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => removeMarketingContact(c.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-600 rounded-md cursor-pointer"
                                  title="Remove contact"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Campaign Composer & Brand AI Drafter */}
              <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-6 lg:p-8 space-y-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Campaign Composer ({activeBrandName} Voice)
                    </h3>
                    <p className="text-slate-500 mt-0.5">
                      Draft campaigns grounded in your Brand Brief and dispatch directly through Brevo ({subscribedSelected.length} target recipient{subscribedSelected.length === 1 ? '' : 's'} ready).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewEmailMode((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {previewEmailMode ? 'Edit Draft' : 'Preview Email'}
                  </button>
                </div>

                {/* AI Brand-Grounded Copy Generator */}
                <div className="p-4 rounded-xl bg-sky-50/60 border border-sky-200/80 space-y-3">
                  <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                    <Sparkles className="w-4 h-4 text-[#0B7CB8]" />
                    Draft with {activeBrandName} Brand Brief AI
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                    <input
                      value={campaignGoal}
                      onChange={(e) => setCampaignGoal(e.target.value)}
                      placeholder="e.g. Quarterly ICU ventilator preventive calibration audit readiness guide"
                      className="md:col-span-6 px-3.5 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      value={campaignSegment}
                      onChange={(e) => setCampaignSegment(e.target.value)}
                      placeholder="Target Segment"
                      className="md:col-span-3 px-3.5 py-2 bg-white border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={handleAiDraftCampaign}
                      disabled={aiDraftingEmail}
                      className="md:col-span-3 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-60 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {aiDraftingEmail ? 'Drafting...' : 'Generate Draft'}
                    </button>
                  </div>
                </div>

                {previewEmailMode ? (
                  <div className="p-6 rounded-xl bg-slate-100/80 border border-slate-200">
                    <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-6 space-y-3 shadow-xs">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#0B7CB8]">
                        {activeBrandName}
                      </div>
                      <h4 className="text-lg font-bold text-slate-900">
                        {campaignDraft.subject || 'Campaign Subject Preview'}
                      </h4>
                      {campaignDraft.previewText && (
                        <p className="text-[11px] text-slate-400 italic">{campaignDraft.previewText}</p>
                      )}
                      <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line pt-2 border-t border-slate-100">
                        {campaignDraft.body || 'Your email message body will preview here.'}
                      </div>
                      <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500">
                        Sent by {state.brevoConfig.senderName || activeBrandName} &lt;
                        {state.brevoConfig.senderEmail || 'Configure Sender in Brevo Setup Wizard'}&gt;
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSendCampaign} className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-medium text-slate-700 mb-1.5">Campaign Title</label>
                        <input
                          value={campaignDraft.title}
                          onChange={(e) => setCampaignDraft((p) => ({ ...p, title: e.target.value }))}
                          placeholder="Q2 Calibration Readiness Briefing"
                          className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-700 mb-1.5">Inbox Preview Text</label>
                        <input
                          value={campaignDraft.previewText}
                          onChange={(e) => setCampaignDraft((p) => ({ ...p, previewText: e.target.value }))}
                          placeholder="Short preheader shown beside the subject line"
                          className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block font-medium text-slate-700 mb-1.5">Email Subject Line *</label>
                        <input
                          required
                          value={campaignDraft.subject}
                          onChange={(e) => setCampaignDraft((p) => ({ ...p, subject: e.target.value }))}
                          placeholder="Clear, calm subject line for your clinical audience"
                          className="w-full px-3.5 py-2 bg-white border border-slate-200 rounded-lg font-medium"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block font-medium text-slate-700 mb-1.5">Email Body *</label>
                        <textarea
                          required
                          rows={7}
                          value={campaignDraft.body}
                          onChange={(e) => setCampaignDraft((p) => ({ ...p, body: e.target.value }))}
                          placeholder="Write your campaign message or click Generate Draft above..."
                          className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg leading-relaxed"
                        />
                      </div>
                    </div>

                    {campaignError && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 font-medium">
                        {campaignError}
                      </div>
                    )}
                    {campaignSuccess && (
                      <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
                        {campaignSuccess}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <div className="text-slate-500">
                        Sender:{' '}
                        <strong>
                          {state.brevoConfig.senderEmail || 'Not set — open Brevo Setup Wizard tab'}
                        </strong>
                      </div>
                      <button
                        type="submit"
                        disabled={sendingCampaign}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-60 text-white font-semibold rounded-lg cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sendingCampaign
                          ? 'Dispatching via Brevo...'
                          : `Send Campaign (${subscribedSelected.length})`}
                      </button>
                    </div>
                  </form>
                )}

                {state.emailCampaigns.length > 0 && (
                  <div className="pt-4 border-t border-slate-200/80 space-y-2.5">
                    <div className="font-bold text-slate-900">Sent Campaigns History</div>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl bg-white">
                      {state.emailCampaigns.map((cmp) => (
                        <div key={cmp.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-semibold text-slate-900">{cmp.subject}</div>
                            <div className="text-slate-500">
                              {cmp.segment} · {cmp.recipientCount} delivered ·{' '}
                              {new Date(cmp.sentAt).toLocaleString()}
                            </div>
                          </div>
                          <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                            {cmp.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SUB-TAB B: BREVO SETUP WIZARD */}
          {brevoSubTab === 'wizard' && (
            <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-6 lg:p-8 space-y-6 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Mail className="w-4 h-4 text-[#0B7CB8]" />
                    Brevo Transactional Email Setup Wizard
                  </div>
                  <p className="text-slate-600 max-w-2xl">
                    Verify your server-side Brevo API connection, select a validated sender identity, configure alert triggers, and test delivery.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {wizardSteps.map((s) => {
                  const active = wizardStep === s.step;
                  const completed = wizardStep > s.step;
                  return (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => setWizardStep(s.step)}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left font-semibold transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0B7CB8] text-white border-[#0B7CB8] shadow-xs'
                          : completed
                            ? 'bg-emerald-50/80 text-emerald-900 border-emerald-200 hover:bg-emerald-100/70'
                            : 'bg-white/80 text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate">{s.label}</span>
                      {completed && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {wizardStep === 1 && (
                <div className="space-y-5">
                  <div className="p-5 rounded-xl bg-slate-50/90 border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">Server-Side Brevo API Secret</h3>
                        <p className="text-slate-600 mt-0.5">
                          Your Brevo API key stays exclusively on the server and is never entered or stored in browser storage.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleVerifyBrevo}
                        disabled={verifyingBrevo}
                        className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-60 text-white font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${verifyingBrevo ? 'animate-spin' : ''}`} />
                        {verifyingBrevo ? 'Verifying Brevo...' : 'Verify Brevo Connection'}
                      </button>
                    </div>

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      {brevoStatusLoading ? (
                        <span className="text-slate-500">Checking server environment...</span>
                      ) : serverKeyConfigured === true ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          BREVO_API_KEY detected on server
                        </span>
                      ) : serverKeyConfigured === false ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          BREVO_API_KEY not set in environment Secrets yet
                        </span>
                      ) : (
                        <span className="text-slate-500">
                          Sign in with server connectivity to check BREVO_API_KEY.
                        </span>
                      )}
                    </div>

                    <div className="p-3.5 rounded-lg bg-white border border-slate-200 space-y-1.5 text-slate-700">
                      <div className="font-semibold text-slate-900">How to configure your Brevo API Key:</div>
                      <ol className="list-decimal pl-4 space-y-1">
                        <li>Open Brevo → <strong>SMTP &amp; API</strong> → <strong>API Keys</strong> and generate a v3 API key.</li>
                        <li>
                          Add <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">BREVO_API_KEY</code> in{' '}
                          <strong>Cloudflare Worker Secrets</strong> or server environment variables.
                        </li>
                        <li>
                          Click <strong>Verify Brevo Connection</strong> above to sync your verified senders.
                        </li>
                      </ol>
                    </div>

                    {verifyError && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 font-medium">
                        {verifyError}
                      </div>
                    )}

                    {verifiedAccount && (
                      <div className="p-4 rounded-lg bg-emerald-50/80 border border-emerald-200 text-emerald-950 space-y-1">
                        <div className="font-bold flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          Connected to Brevo Account
                        </div>
                        <div>
                          Account: <strong>{verifiedAccount.accountEmail || 'Verified'}</strong>
                          {verifiedAccount.companyName ? ` · ${verifiedAccount.companyName}` : ''} · Plan:{' '}
                          <span className="font-mono uppercase">{verifiedAccount.planType}</span>
                        </div>
                        <div>Verified Senders Found: {verifiedAccount.senders.length}</div>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setWizardStep(2)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      Next: Sender Identity
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {wizardStep === 2 && (
                <div className="space-y-5">
                  {verifiedAccount && verifiedAccount.senders.length > 0 && (
                    <div className="p-4 rounded-xl bg-sky-50/70 border border-sky-200 space-y-2">
                      <div className="font-semibold text-slate-900">Select a Verified Brevo Sender</div>
                      <div className="flex flex-wrap gap-2">
                        {verifiedAccount.senders.map((s) => (
                          <button
                            key={`${s.id}-${s.email}`}
                            type="button"
                            onClick={() =>
                              updateBrevoConfig({
                                senderName: s.name || state.brevoConfig.senderName,
                                senderEmail: s.email,
                              })
                            }
                            className={`px-3 py-1.5 rounded-lg border font-medium cursor-pointer transition-colors ${
                              state.brevoConfig.senderEmail === s.email
                                ? 'bg-[#0B7CB8] text-white border-[#0B7CB8]'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {s.name ? `${s.name} (${s.email})` : s.email}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1.5">Sender Display Name *</label>
                      <input
                        value={state.brevoConfig.senderName}
                        onChange={(e) => updateBrevoConfig({ senderName: e.target.value })}
                        placeholder={activeBrandName}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1.5">Verified Brevo Sender Email *</label>
                      <input
                        type="email"
                        value={state.brevoConfig.senderEmail}
                        onChange={(e) => updateBrevoConfig({ senderEmail: e.target.value })}
                        placeholder="alerts@yourhospital.org"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block font-medium text-slate-700 mb-1.5">Reply-To Email (Optional)</label>
                      <input
                        type="email"
                        value={state.brevoConfig.replyToEmail}
                        onChange={(e) => updateBrevoConfig({ replyToEmail: e.target.value })}
                        placeholder="helpdesk@yourhospital.org"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setWizardStep(1)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => setWizardStep(3)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      Next: Alert Triggers
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {wizardStep === 3 && (
                <div className="space-y-5">
                  <div>
                    <label className="block font-medium text-slate-700 mb-1.5">
                      Default Biomedical Alert Recipient Email
                    </label>
                    <input
                      type="email"
                      value={state.brevoConfig.defaultRecipientEmail}
                      onChange={(e) => {
                        updateBrevoConfig({ defaultRecipientEmail: e.target.value });
                        if (!testToEmail) setTestToEmail(e.target.value);
                      }}
                      placeholder="bme.lead@yourhospital.org"
                      className="w-full max-w-md px-3 py-2 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <Bell className="w-4 h-4 text-[#0B7CB8]" />
                      Notification Triggers
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {[
                        {
                          key: 'calibrationDue' as const,
                          title: 'Calibration Due & Overdue Alerts',
                          desc: 'Notify BME lead 15 days before certificate expiry.',
                        },
                        {
                          key: 'ppmDue' as const,
                          title: 'PPM Schedule Reminders',
                          desc: 'Alert assigned biomedical engineers for upcoming PPM tasks.',
                        },
                        {
                          key: 'criticalBreakdown' as const,
                          title: 'Critical Equipment Breakdown Notices',
                          desc: 'Immediate dispatch when high-criticality equipment goes down.',
                        },
                        {
                          key: 'weeklyChecklistDigest' as const,
                          title: 'Weekly Checklist Countersign Digest',
                          desc: 'Weekly summary of unsigned ICU/OT shift checklists.',
                        },
                      ].map((item) => (
                        <label
                          key={item.key}
                          className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50/90 border border-slate-200 cursor-pointer hover:bg-slate-100/70"
                        >
                          <input
                            type="checkbox"
                            checked={state.brevoConfig.triggers[item.key]}
                            onChange={() =>
                              updateBrevoConfig({
                                triggers: {
                                  ...state.brevoConfig.triggers,
                                  [item.key]: !state.brevoConfig.triggers[item.key],
                                },
                              })
                            }
                            className="mt-0.5"
                          />
                          <div>
                            <div className="font-semibold text-slate-900">{item.title}</div>
                            <div className="text-slate-500 mt-0.5">{item.desc}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setWizardStep(2)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={() => setWizardStep(4)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      Next: Send Test Email
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {wizardStep === 4 && (
                <form onSubmit={handleSendTestEmail} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1.5">Recipient Email *</label>
                      <input
                        required
                        type="email"
                        value={testToEmail}
                        onChange={(e) => setTestToEmail(e.target.value)}
                        placeholder="recipient@hospital.org"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 mb-1.5">Email Subject *</label>
                      <input
                        required
                        value={testSubject}
                        onChange={(e) => setTestSubject(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block font-medium text-slate-700 mb-1.5">Test Message Body</label>
                      <textarea
                        rows={3}
                        value={testMessage}
                        onChange={(e) => setTestMessage(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                  </div>

                  <div className="text-slate-600">
                    Sender:{' '}
                    <strong>
                      {state.brevoConfig.senderName || activeBrandName} &lt;
                      {state.brevoConfig.senderEmail || 'BREVO_SENDER_EMAIL env'}&gt;
                    </strong>
                  </div>

                  {testResult && (
                    <div
                      className={`p-3 rounded-lg border font-medium ${
                        testResult.ok
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-red-50 border-red-200 text-red-800'
                      }`}
                    >
                      {testResult.message}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setWizardStep(3)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold rounded-lg cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                    <button
                      type="submit"
                      disabled={sendingTest}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#0B7CB8] hover:bg-[#09699C] disabled:opacity-60 text-white font-semibold rounded-lg cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {sendingTest ? 'Sending via Brevo...' : 'Send Test Email via Brevo'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ACCESS CONTROL & BACKUP */}
      {settingsTab === 'rbac' && (
        <>
          <div className="bg-white/75 backdrop-blur-xl border border-white/85 rounded-xl p-6 space-y-4 text-xs shadow-xs">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
              <div>
                <label className="block font-medium text-slate-700 mb-1.5">Hospital / Facility Name</label>
                <input
                  value={state.hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-medium"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={exportJsonBackup}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0B7CB8] hover:bg-[#09699C] text-white font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON Backup
                </button>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 font-semibold rounded-lg cursor-pointer whitespace-nowrap">
                  <Upload className="w-3.5 h-3.5" />
                  Restore JSON
                  <input type="file" accept="application/json" onChange={handleFileUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    loadDemoData();
                    setImportStatus('Loaded complete sample hospital dataset across all biomedical modules.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Database className="w-3.5 h-3.5" />
                  Load Demo Data
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAllData();
                    setImportStatus('All records cleared.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear All Data
                </button>
              </div>
            </div>
            {importStatus && <div className="text-emerald-700 font-medium">{importStatus}</div>}
          </div>

          <div className="bg-white/75 backdrop-blur-xl border border-white/85 rounded-xl overflow-hidden shadow-xs">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">4-Role Module Access Matrix</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-5 font-semibold">Module</th>
                    {state.roleSettings.map((rs) => (
                      <th key={rs.role} className="py-3 px-5 font-semibold text-center whitespace-nowrap">
                        {rs.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {SUNMEDX_MODULES.map((mod) => (
                    <tr key={mod.id}>
                      <td className="py-2.5 px-5 font-medium text-slate-900 whitespace-nowrap">
                        {mod.label} <span className="text-slate-400">({mod.group})</span>
                      </td>
                      {state.roleSettings.map((rs) => {
                        const enabled = rs.enabledModules.includes(mod.id);
                        const locked = rs.role === 'super_admin' && mod.id === ('settings' as ModuleId);
                        return (
                          <td key={rs.role} className="py-2.5 px-5 text-center">
                            <input
                              type="checkbox"
                              checked={enabled}
                              disabled={locked}
                              onChange={() => toggleRoleModule(rs.role, mod.id)}
                              aria-label={`${mod.label} for ${rs.label}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
