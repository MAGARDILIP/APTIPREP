/**
 * Server-side scoring engine — the authoritative scorer.
 * Client-side score is NEVER trusted.
 */

export function scoreQuestion(question, response, partialMarkingEnabled = false) {
  // No response or empty selection = skipped
  if (!response || !response.selected || response.selected.length === 0) {
    return 0;
  }

  const { type, options, marks, negativeMarks } = question;

  if (type === 'single') {
    const correctIndex = options.findIndex(o => o.isCorrect);
    if (response.selected[0] === correctIndex) {
      return marks;
    }
    if (response.selected.length > 0) {
      return -(negativeMarks || 0);
    }
    return 0;
  }

  if (type === 'multiple') {
    const correctIndices = options
      .map((o, i) => o.isCorrect ? i : -1)
      .filter(i => i >= 0);

    const selected = response.selected;
    const wrongSelected = selected.filter(i => !correctIndices.includes(i));
    const correctSelected = selected.filter(i => correctIndices.includes(i));

    if (partialMarkingEnabled) {
      const partialScore = (correctSelected.length / correctIndices.length) * marks;
      const penalty = wrongSelected.length * (negativeMarks || 0);
      return Math.max(0, partialScore - penalty);
    } else {
      // Full marks only on perfect selection
      const isAllCorrect =
        correctIndices.every(i => selected.includes(i)) &&
        wrongSelected.length === 0;

      if (isAllCorrect) return marks;
      if (selected.length > 0) return -(negativeMarks || 0);
      return 0;
    }
  }

  return 0;
}

/**
 * Score an entire attempt
 */
export function scoreAttempt(test, responses) {
  let totalScore = 0;
  let maxScore = 0;
  const sectionScores = [];

  for (const section of test.sections) {
    let sectionScore = 0;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    for (const question of section.questions) {
      const qMarks = question.marks || section.marksPerQuestion || 1;
      const qNeg = question.negativeMarks ?? section.negativeMarks ?? 0;
      maxScore += qMarks;

      const response = responses.find(
        r => r.questionId.toString() === question._id.toString()
      );

      if (!response || !response.selected || response.selected.length === 0) {
        skipped++;
        continue;
      }

      const questionWithMarks = {
        ...question.toObject ? question.toObject() : question,
        marks: qMarks,
        negativeMarks: qNeg,
      };

      const points = scoreQuestion(questionWithMarks, response, section.partialMarking);
      sectionScore += points;

      if (points > 0) correct++;
      else if (points < 0) wrong++;
      else skipped++;
    }

    totalScore += sectionScore;

    sectionScores.push({
      sectionName: section.name,
      score: Math.round(sectionScore * 100) / 100,
      correct,
      wrong,
      skipped,
      total: section.questions.length,
    });
  }

  return {
    score: Math.round(totalScore * 100) / 100,
    maxScore,
    sectionScores,
  };
}
