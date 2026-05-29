import { create } from 'zustand';
import api from '../utils/api';

const useExamStore = create((set, get) => ({
  // Exam state
  exam: null,          // Exam data (test info, sections, questions)
  attemptId: null,
  currentSection: 0,
  currentQuestion: 0,
  responses: {},       // { questionId: { selected: [], status: 'answered'|'marked'|'not-visited'|'not-answered' } }
  timeRemaining: 0,    // in seconds
  timerActive: false,
  violations: [],
  isSubmitting: false,
  isSubmitted: false,
  result: null,
  isPractice: false,
  cameraStream: null,    // MediaStream ref for cleanup

  // Initialize exam
  initExam: (examData, attemptData) => {
    const responses = {};

    // Build responses map from attempt data or fresh
    examData.sections.forEach((section) => {
      section.questions.forEach((q) => {
        const existingResp = attemptData?.responses?.find(
          (r) => r.questionId === q._id || r.questionId?.toString() === q._id
        );

        responses[q._id] = {
          selected: existingResp?.selected || [],
          status: existingResp?.status || 'not-visited',
          timeTaken: existingResp?.timeTaken || 0,
        };
      });
    });

    // Calculate remaining time
    const startedAt = new Date(examData.startedAt || attemptData?.startedAt);
    const elapsed = Math.floor((Date.now() - startedAt.getTime()) / 1000);
    const totalSeconds = (examData.duration || 60) * 60;
    const remaining = Math.max(0, totalSeconds - elapsed);

    set({
      exam: examData,
      attemptId: examData.attemptId || attemptData?._id,
      currentSection: 0,
      currentQuestion: 0,
      responses,
      timeRemaining: remaining,
      timerActive: true,
      violations: attemptData?.violations || [],
      isSubmitting: false,
      isSubmitted: false,
      result: null,
      isPractice: examData.isPractice || false,
    });

    // Mark first question as visited
    const firstQ = examData.sections[0]?.questions[0];
    if (firstQ && responses[firstQ._id]?.status === 'not-visited') {
      responses[firstQ._id].status = 'not-answered';
      set({ responses: { ...responses } });
    }
  },

  // Navigate to question
  goToQuestion: (sectionIdx, questionIdx) => {
    const { exam, responses } = get();
    const question = exam?.sections[sectionIdx]?.questions[questionIdx];

    if (question) {
      if (responses[question._id]?.status === 'not-visited') {
        const updated = { ...responses };
        updated[question._id] = { ...updated[question._id], status: 'not-answered' };
        set({ currentSection: sectionIdx, currentQuestion: questionIdx, responses: updated });
      } else {
        set({ currentSection: sectionIdx, currentQuestion: questionIdx });
      }
    }
  },

  // Go to next question
  nextQuestion: () => {
    const { exam, currentSection, currentQuestion } = get();
    const section = exam?.sections[currentSection];

    if (currentQuestion < section.questions.length - 1) {
      get().goToQuestion(currentSection, currentQuestion + 1);
    } else if (currentSection < exam.sections.length - 1) {
      get().goToQuestion(currentSection + 1, 0);
    }
  },

  // Go to prev question
  prevQuestion: () => {
    const { exam, currentSection, currentQuestion } = get();

    if (currentQuestion > 0) {
      get().goToQuestion(currentSection, currentQuestion - 1);
    } else if (currentSection > 0) {
      const prevSection = exam.sections[currentSection - 1];
      get().goToQuestion(currentSection - 1, prevSection.questions.length - 1);
    }
  },

  // Select option (by index for alignment with backend model)
  selectOption: (questionId, optionIndex, questionType) => {
    const { responses, attemptId } = get();
    const current = responses[questionId] || { selected: [], status: 'not-answered', timeTaken: 0 };
    let newSelected;

    const isMultiple = questionType === 'multiple';

    if (isMultiple) {
      // Toggle for multiple
      if (current.selected.includes(optionIndex)) {
        newSelected = current.selected.filter((i) => i !== optionIndex);
      } else {
        newSelected = [...current.selected, optionIndex];
      }
    } else {
      // Replace for single
      newSelected = current.selected.includes(optionIndex) ? [] : [optionIndex];
    }

    const status = newSelected.length > 0 ? 'answered' : 'not-answered';
    const updatedResponses = {
      ...responses,
      [questionId]: { ...current, selected: newSelected, status },
    };
    set({ responses: updatedResponses });

    // Save to server
    if (attemptId) {
      api.put(`/attempts/${attemptId}/answer`, {
        questionId,
        selected: newSelected,
        status,
        timeTaken: current.timeTaken,
      }).catch(() => {}); // Silent fail, will retry
    }
  },

  // Mark for review
  markForReview: (questionId) => {
    const { responses, attemptId } = get();
    const current = responses[questionId] || { selected: [], status: 'not-answered', timeTaken: 0 };
    const newStatus = current.status === 'review'
      ? (current.selected.length > 0 ? 'answered' : 'not-answered')
      : 'review';

    const updated = { ...responses, [questionId]: { ...current, status: newStatus } };
    set({ responses: updated });

    if (attemptId) {
      api.put(`/attempts/${attemptId}/answer`, {
        questionId, status: newStatus,
      }).catch(() => {});
    }
  },

  // Clear response
  clearResponse: (questionId) => {
    const { responses, attemptId } = get();
    const current = responses[questionId] || { selected: [], status: 'not-answered', timeTaken: 0 };
    const updated = { ...responses, [questionId]: { ...current, selected: [], status: 'not-answered' } };
    set({ responses: updated });

    if (attemptId) {
      api.put(`/attempts/${attemptId}/answer`, {
        questionId, selected: [], status: 'not-answered',
      }).catch(() => {});
    }
  },

  // Record violation
  addViolation: async (type, details) => {
    const { violations, attemptId } = get();
    const violation = { type, details, timestamp: new Date().toISOString() };
    set({ violations: [...violations, violation] });

    if (attemptId) {
      try {
        const { data } = await api.put(`/attempts/${attemptId}/violation`, { type, details });
        return data; // { count }
      } catch {
        return null;
      }
    }
    return null;
  },

  // Set camera stream for lifecycle management
  setCameraStream: (stream) => set({ cameraStream: stream }),

  // Stop camera stream — aggressive cleanup with multiple strategies
  stopCamera: () => {
    const { cameraStream } = get();
    if (cameraStream) {
      try {
        cameraStream.getTracks().forEach(t => { try { t.stop(); } catch {} });
      } catch {}
    }
    set({ cameraStream: null });
  },

  // Tick timer
  tick: () => {
    const { timeRemaining, timerActive, isPractice } = get();
    if (!timerActive) return;

    if (timeRemaining <= 1) {
      set({ timeRemaining: 0, timerActive: false });
      // Auto-submit when time runs out (both live and practice)
      get().submitExam(true);
    } else {
      set({ timeRemaining: timeRemaining - 1 });
    }
  },

  // Submit exam
  submitExam: async (autoSubmit = false) => {
    const { attemptId, isSubmitting } = get();
    if (isSubmitting || !attemptId) return;

    set({ isSubmitting: true, timerActive: false });

    try {
      const { data } = await api.put(`/attempts/${attemptId}/submit`, { autoSubmit });

      // Stop camera immediately on submission — aggressive cleanup
      try {
        const { cameraStream } = get();
        if (cameraStream) {
          cameraStream.getTracks().forEach(t => { try { t.stop(); } catch {} });
        }
      } catch {}

      set({
        isSubmitted: true,
        isSubmitting: false,
        result: data.result,
        cameraStream: null,
      });
    } catch (error) {
      // Even on submit failure, stop the camera to free the device
      try {
        const { cameraStream } = get();
        if (cameraStream) {
          cameraStream.getTracks().forEach(t => { try { t.stop(); } catch {} });
          set({ cameraStream: null });
        }
      } catch {}

      set({ isSubmitting: false });
      if (!autoSubmit) {
        throw error;
      }
    }
  },

  // Get question counts by status
  getStatusCounts: () => {
    const { responses } = get();
    const counts = { answered: 0, review: 0, 'not-answered': 0, 'not-visited': 0 };
    Object.values(responses).forEach((r) => {
      counts[r.status] = (counts[r.status] || 0) + 1;
    });
    return counts;
  },

  // Reset store
  resetExam: () => {
    // Stop camera before resetting
    const { cameraStream } = get();
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
    }
    set({
      exam: null, attemptId: null, currentSection: 0, currentQuestion: 0,
      responses: {}, timeRemaining: 0, timerActive: false, violations: [],
      isSubmitting: false, isSubmitted: false, result: null, isPractice: false,
      cameraStream: null,
    });
  },
}));

export default useExamStore;
