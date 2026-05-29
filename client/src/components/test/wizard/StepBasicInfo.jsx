import { useState, useEffect } from 'react';
import api from '../../../utils/api';

export default function StepBasicInfo({ data, onChange }) {
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);

  useEffect(() => {
    api.get('/categories').then(({ data }) => {
      setCategories(data.categories || []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (data.category) {
      api.get(`/categories/${data.category}/subcategories`).then(({ data: res }) => {
        setSubcategories(res.subcategories || []);
      }).catch(() => setSubcategories([]));
    } else {
      setSubcategories([]);
    }
  }, [data.category]);

  const update = (field, value) => onChange({ ...data, [field]: value });

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-xl font-bold text-[rgb(var(--text-primary))] mb-1">Basic Information</h2>
        <p className="text-sm text-[rgb(var(--text-secondary))]">Set the title, description, and basic settings for your test.</p>
      </div>

      {/* Title */}
      <div>
        <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Test Title *</label>
        <input
          type="text"
          value={data.title || ''}
          onChange={(e) => update('title', e.target.value)}
          placeholder="e.g. Quantitative Aptitude Mock Test #1"
          className="input-field"
          maxLength={200}
        />
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Description</label>
        <textarea
          value={data.description || ''}
          onChange={(e) => update('description', e.target.value)}
          placeholder="Describe what this test covers, target audience, etc."
          rows={3}
          className="input-field text-sm"
        />
      </div>

      {/* Category & Subcategory */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Category</label>
          <select
            value={data.category || ''}
            onChange={(e) => update('category', e.target.value)}
            className="input-field"
          >
            <option value="">Select category</option>
            {categories.map(c => (
              <option key={c._id} value={c._id}>{c.icon} {c.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Subcategory</label>
          <select
            value={data.subcategory || ''}
            onChange={(e) => update('subcategory', e.target.value)}
            className="input-field"
            disabled={!data.category}
          >
            <option value="">Select subcategory</option>
            {subcategories.map(s => (
              <option key={s._id} value={s._id}>{s.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Duration (minutes) *</label>
          <input
            type="number"
            value={data.duration ?? ''}
            onChange={(e) => update('duration', e.target.value === '' ? '' : parseInt(e.target.value))}
            onBlur={() => { if (!data.duration || data.duration < 1) update('duration', 60); }}
            min={5}
            max={300}
            className="input-field"
          />
        </div>
        <div className="flex items-end">
          <p className="text-xs text-[rgb(var(--text-tertiary))] pb-2">
            📋 Live: 1 attempt • Unlimited practice after completion
          </p>
        </div>
      </div>

      {/* Instructions */}
      <div>
        <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Test Instructions</label>
        <textarea
          value={data.instructions || ''}
          onChange={(e) => update('instructions', e.target.value)}
          placeholder="Instructions shown to students before starting the test..."
          rows={4}
          className="input-field text-sm"
        />
      </div>

      {/* Tags */}
      <div>
        <label className="block text-sm font-medium text-[rgb(var(--text-secondary))] mb-1.5">Tags</label>
        <input
          type="text"
          value={data.tags?.join(', ') || ''}
          onChange={(e) => update('tags', e.target.value.split(',').map(t => t.trim()).filter(Boolean))}
          placeholder="math, aptitude, placement (comma separated)"
          className="input-field"
        />
      </div>
    </div>
  );
}
