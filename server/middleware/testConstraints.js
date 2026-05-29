/**
 * Test Constraints Middleware — Enforces edit/delete rules based on test status.
 * 
 * Rules per Section 14 of the spec:
 * - Draft: Full edit allowed
 * - Scheduled: Can edit title, description, schedule. Cannot change questions/marks.
 * - Live: No edits allowed (blocked entirely)
 * - Ended: Can edit title, description, explanation only
 * 
 * Delete rules:
 * - Draft: Owner or admin can delete
 * - Scheduled: Owner or admin can delete (cancels schedule)
 * - Live: Cannot delete (must end first)
 * - Ended: Admin only can delete
 */
import Test from '../models/Test.js';

const DRAFT_ALLOWED = 'all';
const SCHEDULED_ALLOWED = ['title', 'description', 'instructions', 'startTime', 'endTime', 'tags'];
const ENDED_ALLOWED = ['title', 'description', 'instructions'];

export const enforceEditConstraints = async (req, res, next) => {
  try {
    const test = await Test.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    // Authorization
    const isOwner = test.createdBy.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to edit this test' });
    }

    // Status-based constraints
    switch (test.status) {
      case 'live':
        return res.status(403).json({
          message: 'Cannot edit a live test. Wait until it ends or use emergency end.',
        });

      case 'scheduled': {
        const updates = Object.keys(req.body);
        const forbidden = updates.filter((field) => !SCHEDULED_ALLOWED.includes(field));
        if (forbidden.length > 0) {
          return res.status(403).json({
            message: `Cannot modify ${forbidden.join(', ')} on a scheduled test. Only title, description, instructions, and schedule times can be changed.`,
          });
        }
        break;
      }

      case 'ended': {
        const updates = Object.keys(req.body);
        const forbidden = updates.filter((field) => !ENDED_ALLOWED.includes(field));
        if (forbidden.length > 0) {
          return res.status(403).json({
            message: `Cannot modify ${forbidden.join(', ')} on an ended test. Only title, description, and instructions can be changed.`,
          });
        }
        break;
      }

      case 'draft':
      default:
        // Full edit allowed
        break;
    }

    // Attach test to request for downstream use
    req.test = test;
    next();
  } catch (error) {
    console.error('Test constraint check error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const enforceDeleteConstraints = async (req, res, next) => {
  try {
    const test = await Test.findById(req.params.id);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    const isOwner = test.createdBy.toString() === req.user.id;
    const isAdmin = req.user.role === 'admin';

    switch (test.status) {
      case 'live':
        return res.status(403).json({
          message: 'Cannot delete a live test. Use emergency end first.',
        });

      case 'ended':
        if (!isAdmin) {
          return res.status(403).json({
            message: 'Only admins can delete ended tests.',
          });
        }
        break;

      default:
        if (!isOwner && !isAdmin) {
          return res.status(403).json({ message: 'Not authorized to delete this test' });
        }
        break;
    }

    req.test = test;
    next();
  } catch (error) {
    console.error('Delete constraint check error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export default { enforceEditConstraints, enforceDeleteConstraints };
