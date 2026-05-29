import { parse } from 'csv-parse/sync';

/**
 * Parse CSV content into question objects
 * Expected columns: question_text, type, option_a, option_b, option_c, option_d, option_e, option_f, correct_options, explanation, subject, topic, group, language, difficulty, marks, negative_marks
 */
export function parseCSV(csvContent) {
  const errors = [];
  const questions = [];

  let records;
  try {
    records = parse(csvContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    });
  } catch (err) {
    return { questions: [], errors: [{ row: 0, message: `CSV parsing failed: ${err.message}` }] };
  }

  records.forEach((row, index) => {
    const rowNum = index + 2; // +2 for header row + 0-indexing
    const rowErrors = [];

    // Required fields
    if (!row.question_text?.trim()) {
      rowErrors.push('Missing question_text');
    }

    if (!row.group?.trim()) {
      rowErrors.push('Missing group');
    }

    const validTypes = ['single', 'multiple'];
    if (!validTypes.includes(row.type?.trim().toLowerCase())) {
      rowErrors.push(`Invalid type "${row.type}". Must be: ${validTypes.join(', ')}`);
    }

    // Parse options (at least 2 required)
    const optionKeys = ['option_a', 'option_b', 'option_c', 'option_d', 'option_e', 'option_f'];
    const options = [];
    for (const key of optionKeys) {
      if (row[key]?.trim()) {
        options.push({ text: row[key].trim(), isCorrect: false });
      }
    }

    if (options.length < 2) {
      rowErrors.push('At least 2 options required (option_a, option_b)');
    }

    // Parse correct options
    if (!row.correct_options?.trim()) {
      rowErrors.push('Missing correct_options');
    } else {
      const correctLetters = row.correct_options.split(',').map(s => s.trim().toUpperCase());
      const letterMap = { A: 0, B: 1, C: 2, D: 3, E: 4, F: 5 };

      for (const letter of correctLetters) {
        const idx = letterMap[letter];
        if (idx === undefined || idx >= options.length) {
          rowErrors.push(`Invalid correct option "${letter}"`);
        } else {
          options[idx].isCorrect = true;
        }
      }

      // Validate single type has exactly 1 correct
      const type = row.type?.trim().toLowerCase();
      const correctCount = options.filter(o => o.isCorrect).length;
      if (type === 'single' && correctCount !== 1) {
        rowErrors.push(`Single correct type must have exactly 1 correct option, found ${correctCount}`);
      }
      if (type === 'multiple' && correctCount < 1) {
        rowErrors.push('Multiple correct type must have at least 1 correct option');
      }
    }

    if (rowErrors.length > 0) {
      errors.push({ row: rowNum, message: rowErrors.join('; '), data: row });
    } else {
      const type = row.type?.trim().toLowerCase();
      questions.push({
        text: row.question_text.trim(),
        type: type,
        options,
        explanation: row.explanation?.trim() || '',
        subject: row.subject?.trim() || '',
        topic: row.topic?.trim() || '',
        group: row.group?.trim() || '',
        language: row.language?.trim().toLowerCase() || '',
        difficulty: ['easy', 'medium', 'hard'].includes(row.difficulty?.trim().toLowerCase())
          ? row.difficulty.trim().toLowerCase()
          : 'medium',
        marks: parseFloat(row.marks) || 1,
        negativeMarks: parseFloat(row.negative_marks) || 0,
        tags: row.tags ? row.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      });
    }
  });

  return { questions, errors };
}

/**
 * Parse JSON content into question objects
 */
export function parseJSON(jsonContent) {
  const errors = [];
  const questions = [];

  let data;
  try {
    data = JSON.parse(jsonContent);
  } catch (err) {
    return { questions: [], errors: [{ row: 0, message: `JSON parsing failed: ${err.message}` }] };
  }

  if (!Array.isArray(data)) {
    return { questions: [], errors: [{ row: 0, message: 'JSON must be an array of questions' }] };
  }

  data.forEach((item, index) => {
    const rowErrors = [];

    if (!item.text?.trim()) rowErrors.push('Missing text');

    const validTypes = ['single', 'multiple'];
    if (!validTypes.includes(item.type)) rowErrors.push(`Invalid type "${item.type}". Must be: ${validTypes.join(', ')}`);

    if (!Array.isArray(item.options) || item.options.length < 2) {
      rowErrors.push('At least 2 options required');
    } else {
      const hasCorrect = item.options.some(o => o.isCorrect === true);
      if (!hasCorrect) rowErrors.push('At least one option must be marked isCorrect: true');
    }

    if (rowErrors.length > 0) {
      errors.push({ row: index + 1, message: rowErrors.join('; '), data: item });
    } else {
      questions.push({
        text: item.text,
        type: item.type,
        options: item.options.map(o => ({
          text: o.text,
          isCorrect: Boolean(o.isCorrect),
        })),
        explanation: item.explanation || '',
        subject: item.subject || '',
        topic: item.topic || '',
        group: item.group || '',
        language: item.language?.toLowerCase() || '',
        difficulty: ['easy', 'medium', 'hard'].includes(item.difficulty) ? item.difficulty : 'medium',
        marks: item.marks || 1,
        negativeMarks: item.negativeMarks || 0,
        tags: item.tags || [],
        codeSnippet: item.codeSnippet || '',
        imageUrl: item.imageUrl || '',
      });
    }
  });

  return { questions, errors };
}

/**
 * Generate CSV template content
 */
export function generateCSVTemplate() {
  const header = 'question_text,type,option_a,option_b,option_c,option_d,correct_options,explanation,subject,topic,group,language,difficulty,marks,negative_marks,tags';
  const example1 = '"What is 2 + 2?",single,"3","4","5","6",B,"2 + 2 = 4",Mathematics,Arithmetic,"Aptitude Set A",,easy,1,0.25,"math,basic"';
  const example2 = '"Which are prime numbers?",multiple,"2","4","7","9","A,C","2 and 7 are prime",Mathematics,Number Theory,"Aptitude Set A",,medium,2,0.5,"math,prime"';
  const example3 = '"What is the output of: print(type([]))",single,"<class \'list\'>","<class \'tuple\'>","<class \'dict\'>","<class \'set\'>",A,"[] creates a list in Python",Computer Science,Python Basics,"Python Set B",python,easy,1,0.25,"python,basics"';

  return `${header}\n${example1}\n${example2}\n${example3}`;
}
