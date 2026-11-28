import React, { useEffect, useState } from 'react';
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
  Download,
  LifeBuoy,
  Mail,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { EQUIPMENT_TYPE_PRESETS, SUNMEDX_MODULES } from '../data/seedData';
import { useCmms } from '../store/useCmmsStore';
import { ModuleId, StaffTrainingRecord, TrainingCourse, TrainingCourseModule } from '../types/cmms';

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

export const ServiceAssistantView: React.FC = () => {
  const { state, ppmCompletionRate, overdueCalibrationsCount, fleetMtbfHours } = useCmms();
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text: `SunMedX Biomedical Operations Guide ready. Live fleet: ${state.equipments.length} registered equipment, ${ppmCompletionRate}% PPM completion rate, ${overdueCalibrationsCount} overdue calibrations.`,
    },
  ]);

  const answerQuery = (q: string) => {
    const lower = q.toLowerCase();
    if (lower.includes('retention') || lower.includes('year')) {
      return 'Record Retention Policy: PPM Logs = 3 years; Calibration Certificates = 3 years + equipment life; Daily Checklists = 3 years; Breakdown Logs = 3 years; Incident Reports = 5 years; Equipment History Card (EHC) = Life of equipment + 3 years.';
    }
    if (lower.includes('mtbf') || lower.includes('rca') || lower.includes('breakdown')) {
      return `Current fleet MTBF: ${fleetMtbfHours > 0 ? `${fleetMtbfHours.toLocaleString()} hours` : 'pending data'}. Repeated failures (>2 occurrences) on any equipment trigger a mandatory Root Cause Analysis (RCA), spares traceability, verification test results, and engineer Employee ID sign-off.`;
    }
    if (lower.includes('checklist') || lower.includes('nurse') || lower.includes('rt')) {
      return 'Daily Pre-Use Checklists are signed by Registered Nurses / Respiratory Therapists / Technicians, countersigned weekly by the Unit/ICU In-charge, and retained for a minimum of 3 years.';
    }
    if (lower.includes('ai') || lower.includes('predict')) {
      return 'Open Intelligence → Predictive Maintenance to run Gemini AI fleet failure forecasting across operating hours, breakdown history, and calibration status.';
    }
    return 'SunMedX supports hospital-wide medical electrical safety (IS/IEC 60601-1), equipment-specific standards (e.g., IS/IEC 80601-2-12 for critical care ventilators), CDSCO device tracking, and traceable calibration management.';
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const reply = answerQuery(query);
    setMessages((m) => [...m, { role: 'user', text: query }, { role: 'assistant', text: reply }]);
    setQuery('');
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <p className="text-xs text-slate-500">Operational Workflow & Biomedical Fleet Guidance</p>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Support AI Assistant</h2>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          'What are the record retention periods?',
          'When is formal RCA mandatory for breakdowns?',
          'Daily pre-use checklist sign-off rules',
          'How does AI Predictive Maintenance work?',
        ].map((prompt) => (
          <button
            key={prompt}
            onClick={() => setMessages((m) => [...m, { role: 'user', text: prompt }, { role: 'assistant', text: answerQuery(prompt) }])}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-200 hover:border-sky-400 rounded-lg text-slate-700 cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`p-4 rounded-lg text-xs leading-relaxed ${
                msg.role === 'user' ? 'bg-sky-50 text-sky-950 ml-8' : 'bg-slate-50 text-slate-800 mr-8'
              }`}
            >
              <div className="font-semibold mb-1">{msg.role === 'user' ? 'You' : 'Biomedical Operations Guide'}</div>
              <div>{msg.text}</div>
            </div>
          ))}
        </div>

        <form onSubmit={handleSend} className="flex gap-2 pt-3 border-t border-slate-100">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask about retention periods, MTBF, RCA, calibration, or daily checklists..."
            className="flex-1 px-3 py-2.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-sky-600"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0B7CB8] hover:bg-[#09699C] rounded-lg"
          >
            <Send className="w-3.5 h-3.5" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
};

export const HelpDocsView: React.FC = () => {
  const { setActiveModule } = useCmms();
  const [section, setSection] = useState<'overview' | 'modules' | 'roles' | 'support'>('overview');

  return (
    <div className="space-y-8 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            SunMedX Biomedical Services User Manual, App Functionality &amp; Support Documentation
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">Help &amp; Docs</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <button
            type="button"
            onClick={() => setActiveModule('servicebot')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LifeBuoy className="w-3.5 h-3.5 text-[#0B7CB8]" />
            Open Support AI Assistant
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
                <strong>Instant Policy &amp; Workflow Help:</strong> Use the <strong>Support AI Assistant</strong> in
                the Support menu for immediate answers on record retention periods, RCA thresholds, and pre-use sign-off
                rules.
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

export const SettingsRbacView: React.FC = () => {
  const {
    state,
    authToken,
    currentUser,
    setHospitalName,
    toggleRoleModule,
    updateBrevoConfig,
    exportJsonBackup,
    importJsonBackup,
    clearAllData,
  } = useCmms();
  const [settingsTab, setSettingsTab] = useState<'rbac' | 'brevo'>('rbac');
  const [importStatus, setImportStatus] = useState<string>('');

  // Brevo Email Wizard state (Brevo-only, zero API keys in browser)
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
    `${state.hospitalName || 'SunMedX'} — Brevo Alert Verification`
  );
  const [testMessage, setTestMessage] = useState(
    'This test email confirms Brevo transactional email delivery is configured for SunMedX Biomedical Services alerts.'
  );
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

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
            senderName: data.defaultSenderName || state.brevoConfig.senderName,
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

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Hospital Identity, Role-Based Access Control, JSON Backups &amp; Brevo Email Setup
          </p>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
            Settings &amp; Access Governance
          </h2>
        </div>

        <SegmentedTabs
          value={settingsTab}
          onChange={setSettingsTab}
          options={[
            { id: 'rbac', label: 'Access Control & Backup', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
            { id: 'brevo', label: 'Brevo Email Wizard', icon: <Mail className="w-3.5 h-3.5" /> },
          ]}
        />
      </div>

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
              <h3 className="text-sm font-semibold text-slate-900">SunMedX 4-Role Module Access Matrix</h3>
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

      {settingsTab === 'brevo' && (
        <div className="bg-white/80 backdrop-blur-xl border border-white/90 rounded-2xl p-6 lg:p-8 space-y-6 shadow-xs text-xs">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200/80 pb-5">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Mail className="w-4 h-4 text-[#0B7CB8]" />
                Brevo Transactional Email Setup Wizard
              </div>
              <p className="text-slate-600 max-w-2xl">
                Configure hospital biomedical alerts (calibration reminders, PPM schedules, and critical breakdown notices) exclusively through Brevo v3 REST API.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-sky-50 border border-sky-200 text-sky-800 font-semibold whitespace-nowrap">
              Provider: Brevo Only
            </span>
          </div>

          {/* 4-Step Wizard Navigation */}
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

          {/* Step 1: Brevo API Key Server Environment Check */}
          {wizardStep === 1 && (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-slate-50/90 border border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Server-Side Brevo API Secret</h3>
                    <p className="text-slate-600 mt-0.5">
                      For security, your Brevo API key stays exclusively on the server and is never entered or stored in browser storage.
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
                    <li>Open your Brevo dashboard → <strong>SMTP &amp; API</strong> → <strong>API Keys</strong> and create a v3 key.</li>
                    <li>
                      Add <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">BREVO_API_KEY</code> in{' '}
                      <strong>Settings → Secrets</strong> (or Cloudflare Worker / server environment secrets).
                    </li>
                    <li>
                      Optionally set <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">BREVO_SENDER_EMAIL</code> and{' '}
                      <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">BREVO_SENDER_NAME</code>, then click{' '}
                      <strong>Verify Brevo Connection</strong> above.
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

          {/* Step 2: Verified Brevo Sender Identity */}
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
                    placeholder="SunMedX Biomedical Services"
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
                    placeholder="bme.helpdesk@yourhospital.org"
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

          {/* Step 3: Biomedical Alert Triggers & Default Recipient */}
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

          {/* Step 4: Send Live Test Email via Brevo */}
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
                  {state.brevoConfig.senderName || 'SunMedX Biomedical Services'} &lt;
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
  );
};
