import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../utils/api';

import { FileEdit, Library, FolderOpen, Settings, CheckSquare, Rocket, ArrowRight, ArrowLeft } from 'lucide-react';

import StepBasicInfo from '../components/test/wizard/StepBasicInfo';
import StepQuestions from '../components/test/wizard/StepQuestions';
import StepSections from '../components/test/wizard/StepSections';
import StepSettings from '../components/test/wizard/StepSettings';
import StepReview from '../components/test/wizard/StepReview';

const STEPS = [
  { key: 'basic', label: 'Basic Info', icon: <FileEdit className="w-5 h-5" />, component: StepBasicInfo },
  { key: 'questions', label: 'Questions', icon: <Library className="w-5 h-5" />, component: StepQuestions },
  { key: 'sections', label: 'Sections', icon: <FolderOpen className="w-5 h-5" />, component: StepSections },
  { key: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" />, component: StepSettings },
  { key: 'review', label: 'Review', icon: <CheckSquare className="w-5 h-5" />, component: StepReview },
];

export default function CreateTest() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [loadingDraft, setLoadingDraft] = useState(!!id);
  const [currentStep, setCurrentStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [testData, setTestData] = useState({
    title: '',
    description: '',
    instructions: '',
    category: '',
    subcategory: '',
    duration: 60,
    accessType: 'invite',
    tags: [],
    selectedQuestions: [],
    sections: [],
    scheduledStart: '',
    scheduledEnd: '',
    proctoring: {
      fullscreen: true,
      tabSwitch: true,
      webcam: false,
      blockKeyboard: false,
    },
    showLeaderboard: true,
    shuffleQuestions: false,
    shuffleOptions: false,
    showResultAfter: 'submit',
  });

  useEffect(() => {
    if (!id) return;
    const fetchDraft = async () => {
      try {
        const { data } = await api.get(`/tests/${id}`);
        const t = data.test;
        
        let selectedQs = [];
        if (t.sections && t.sections.length > 0) {
          selectedQs = t.sections.flatMap(s => s.questions || []);
        }

        setTestData({
          title: t.title || '',
          description: t.description || '',
          instructions: t.instructions || '',
          category: t.categoryId?._id || t.categoryId || '',
          subcategory: t.subcategoryId?._id || t.subcategoryId || '',
          duration: t.duration || 60,
          accessType: t.accessType || 'invite',
          tags: t.tags || [],
          selectedQuestions: selectedQs,
          sections: t.sections || [],
          scheduledStart: t.startTime ? new Date(t.startTime).toISOString().slice(0, 16) : '',
          scheduledEnd: t.endTime ? new Date(t.endTime).toISOString().slice(0, 16) : '',
          proctoring: {
            fullscreen: t.settings?.fullscreenEnforced ?? true,
            tabSwitch: t.settings?.tabSwitchDetection ?? true,
            webcam: t.settings?.cameraRequired ?? false,
            blockKeyboard: t.settings?.blockKeyboard ?? false,
          },
          showLeaderboard: t.settings?.showLeaderboardDuringTest ?? true,
          shuffleQuestions: t.shuffleQuestions ?? false,
          shuffleOptions: t.shuffleOptions ?? false,
          showResultAfter: t.showResultAfter || 'submit',
        });
      } catch (err) {
        toast.error('Failed to load draft');
        navigate('/my-tests');
      } finally {
        setLoadingDraft(false);
      }
    };
    fetchDraft();
  }, [id, navigate]);

  const StepComponent = STEPS[currentStep].component;

  const canGoNext = () => {
    switch (currentStep) {
      case 0: return testData.title?.trim().length > 0;
      case 1: return (testData.selectedQuestions || []).length > 0;
      case 2: return (testData.sections || []).some(s => s.questions?.length > 0);
      case 3: {
        if (!testData.scheduledStart || !testData.scheduledEnd) return false;
        const windowMs = new Date(testData.scheduledEnd) - new Date(testData.scheduledStart);
        const durationMs = (testData.duration || 60) * 60000;
        return windowMs >= durationMs;
      }
      case 4: return true;
      default: return true;
    }
  };

  const goNext = () => {
    if (currentStep === 1 && (!testData.sections || testData.sections.length === 0)) {
      // Auto-create a section with all selected questions
      setTestData(prev => ({
        ...prev,
        sections: [{
          name: 'Section 1',
          questions: (prev.selectedQuestions || []).map(q => q._id || q),
          marksPerQuestion: 1,
          negativeMarks: 0.25,
          partialMarking: false,
        }],
      }));
    }
    setCurrentStep(s => Math.min(STEPS.length - 1, s + 1));
  };

  const goBack = () => {
    setCurrentStep(s => Math.max(0, s - 1));
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      const payload = buildPayload();
      if (id) {
        await api.put(`/tests/${id}`, payload);
      } else {
        await api.post('/tests', payload);
      }
      toast.success('Test saved as draft!');
      navigate('/my-tests');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save test');
    } finally {
      setSaving(false);
    }
  };

    const handlePublish = async () => {
    if (!testData.scheduledStart || !testData.scheduledEnd) {
      toast.error('Start time and end time are required');
      return;
    }
    const windowMs = new Date(testData.scheduledEnd) - new Date(testData.scheduledStart);
    const durationMs = (testData.duration || 60) * 60000;
    if (windowMs < durationMs) {
      toast.error(`Test window must be at least ${testData.duration || 60} minutes (equal to the test duration)`);
      return;
    }
    setSaving(true);
    try {
      const payload = buildPayload();
      let testId = id;
      if (id) {
        await api.put(`/tests/${id}`, payload);
      } else {
        const { data: createRes } = await api.post('/tests', payload);
        testId = createRes.test._id;
      }
      await api.put(`/tests/${testId}/publish`);
      toast.success('Test published! 🎉');
      navigate('/my-tests');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to publish test');
    } finally {
      setSaving(false);
    }
  };

  const buildPayload = () => {
    const sections = (testData.sections || []).map(s => ({
      name: s.name,
      questions: s.questions,
      marksPerQuestion: s.marksPerQuestion || 1,
      negativeMarks: s.negativeMarks || 0,
      partialMarking: s.partialMarking || false,
    }));

    return {
      title: testData.title,
      description: testData.description,
      instructions: testData.instructions,
      category: testData.category || undefined,
      subcategory: testData.subcategory || undefined,
      sections,
      duration: testData.duration,
      scheduledStart: testData.scheduledStart || undefined,
      scheduledEnd: testData.scheduledEnd || undefined,
      accessType: testData.accessType,
      maxAttempts: 1,
      proctoring: testData.proctoring,
      shuffleQuestions: testData.shuffleQuestions,
      shuffleOptions: testData.shuffleOptions,
      showLeaderboard: testData.showLeaderboard,
      showResultAfter: testData.showResultAfter,
      tags: testData.tags,
    };
  };

  if (loadingDraft) {
    return (
      <div className="min-h-screen bg-[rgb(var(--bg-primary))] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-violet-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-[rgb(var(--text-primary))]">
          Create Test
        </h1>
        <p className="text-[rgb(var(--text-secondary))] mt-1">
          Build and configure your aptitude test step by step.
        </p>
      </div>

      {/* Step Indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-between relative">
          {/* Progress line */}
          <div className="absolute top-5 left-0 right-0 h-0.5" style={{ backgroundColor: 'rgb(var(--border-primary))' }}>
            <div
              className="h-full gradient-primary transition-all duration-500"
              style={{ width: `${(currentStep / (STEPS.length - 1)) * 100}%` }}
            />
          </div>

          {STEPS.map((step, i) => (
            <button
              key={step.key}
              onClick={() => i <= currentStep && setCurrentStep(i)}
              className="relative z-10 flex flex-col items-center gap-2"
              disabled={i > currentStep}
            >
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-semibold transition-all shadow-sm ${
                i < currentStep
                  ? 'gradient-primary text-white'
                  : i === currentStep
                    ? 'gradient-primary text-white shadow-glow'
                    : 'bg-[rgb(var(--bg-card))] text-[rgb(var(--text-tertiary))] border-2'
              }`} style={i > currentStep ? { borderColor: 'rgb(var(--border-primary))' } : {}}>
                {i < currentStep ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                ) : (
                  <span>{step.icon}</span>
                )}
              </div>
              <span className={`text-xs font-medium hidden sm:block ${
                i <= currentStep ? 'text-[rgb(var(--text-primary))]' : 'text-[rgb(var(--text-tertiary))]'
              }`}>
                {step.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Step Content */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          <StepComponent
            data={testData}
            onChange={setTestData}
          />
        </motion.div>
      </AnimatePresence>

      {/* Navigation */}
      <div className="mt-8 flex items-center justify-between pt-6 border-t" style={{ borderColor: 'rgb(var(--border-primary))' }}>
        <div>
          {currentStep > 0 && (
            <button onClick={goBack} className="btn-secondary py-2.5 px-5 text-sm flex items-center gap-2 hover:bg-[rgb(var(--border-primary))] transition-colors">
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          {/* Save Draft (available from step 1 onwards) */}
          {currentStep >= 1 && testData.title?.trim() && (
            <button
              onClick={handleSaveDraft}
              disabled={saving}
              className="btn-secondary py-2.5 px-5 text-sm"
            >
              {saving ? 'Saving...' : 'Save Draft'}
            </button>
          )}

          {/* Next / Publish */}
          {currentStep < STEPS.length - 1 ? (
            <button
              onClick={goNext}
              disabled={!canGoNext()}
              className="btn-primary py-2.5 px-5 text-sm flex items-center gap-2 disabled:opacity-50"
            >
              Next
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={handlePublish}
              disabled={saving || !testData.title?.trim() || !testData.sections?.some(s => s.questions?.length > 0)}
              className="btn-primary py-2.5 px-5 text-sm flex items-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Publishing...
                </>
              ) : (
                <>
                  <Rocket className="w-4 h-4" /> Publish Test
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
