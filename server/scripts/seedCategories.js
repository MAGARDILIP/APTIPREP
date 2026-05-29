import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';

const categoriesData = [
  {
    name: 'Placement Preparation',
    icon: 'target',
    description: 'Prepare for campus placements and off-campus drives',
    subcategories: [
      'Quantitative Aptitude', 'Logical Reasoning', 'Verbal Ability',
      'Data Interpretation', 'Coding MCQs',
    ],
  },
  {
    name: 'Competitive Exams',
    icon: 'trophy',
    description: 'Prepare for national and international competitive examinations',
    subcategories: [
      'CAT', 'GATE', 'GRE', 'GMAT', 'SSC CGL', 'UPSC CSAT', 'Bank PO',
    ],
  },
  {
    name: 'Programming Languages',
    icon: 'code',
    description: 'Test your programming and CS fundamentals knowledge',
    subcategories: [
      'C', 'C++', 'Java', 'Python', 'JavaScript', 'SQL',
      'Data Structures', 'OS Concepts', 'DBMS', 'Computer Networks',
    ],
  },
  {
    name: 'College Academics',
    icon: 'graduation',
    description: 'Subject-wise tests for college curriculum',
    subcategories: [
      'Mathematics', 'Physics', 'Chemistry', 'Computer Science', 'Electronics',
    ],
  },
  {
    name: 'Company Specific',
    icon: 'building',
    description: 'Practice tests tailored for specific company recruitment patterns',
    subcategories: [
      'TCS NQT', 'Infosys', 'Wipro NLTH', 'Accenture',
      'Cognizant', 'HCL', 'Capgemini',
    ],
  },
  {
    name: 'Mock Tests',
    icon: 'document',
    description: 'Full-length and sectional mock tests for practice',
    subcategories: [
      'Full Mock', 'Sectional Mock', 'Speed Test (10 min)', 'Daily Challenge',
    ],
  },
  {
    name: 'Custom',
    icon: 'sparkle',
    description: 'Create custom tests for your group or class',
    subcategories: [
      'Friend Group Test', 'Class Test', 'Custom Topic',
    ],
  },
];

async function seedCategories() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Clear existing and re-seed
    await Category.deleteMany({});
    await Subcategory.deleteMany({});
    console.log('Cleared existing categories');

    for (let i = 0; i < categoriesData.length; i++) {
      const catData = categoriesData[i];
      const slug = catData.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

      const category = await Category.create({
        name: catData.name,
        slug,
        icon: catData.icon,
        description: catData.description,
        order: i + 1,
      });

      console.log(`[OK] Category: ${catData.name}`);

      for (let j = 0; j < catData.subcategories.length; j++) {
        const subName = catData.subcategories[j];
        let subSlug = subName.toLowerCase();
        if (subName === 'C++') {
          subSlug = 'cpp';
        } else {
          subSlug = subSlug.replace(/\s+/g, '-').replace(/[^a-z0-9-()]/g, '');
        }

        await Subcategory.create({
          categoryId: category._id,
          name: subName,
          slug: subSlug,
          order: j + 1,
        });
      }

      console.log(`   + ${catData.subcategories.length} subcategories`);
    }

    console.log('\n[OK] All categories and subcategories seeded!');
    process.exit(0);
  } catch (error) {
    console.error('[ERROR] Seed categories error:', error);
    process.exit(1);
  }
}

seedCategories();
