/**
 * Invite Controller — Generate, send, and redeem test invitations.
 */
import Invite from '../models/Invite.js';
import Test from '../models/Test.js';
import User from '../models/User.js';
import { generateInviteCode } from '../utils/inviteCodeGen.js';
import { sendInviteEmail } from '../services/emailService.js';
import { createNotification } from '../services/notificationService.js';

// POST /api/invites/generate — Generate invite code for a test
export const generateInvite = async (req, res) => {
  try {
    const { testId, maxUses = 0, expiresIn = 7 } = req.body;

    const test = await Test.findById(testId);
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    if (test.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const code = await generateInviteCode();
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';

    const invite = await Invite.create({
      testId,
      code,
      link: `${clientUrl}/join/${code}`,
      createdBy: req.user.id,
      maxUses,
      expiresAt: new Date(Date.now() + expiresIn * 24 * 60 * 60 * 1000),
    });

    // Also update the test's invite code
    test.inviteCode = code;
    test.inviteLink = invite.link;
    await test.save();

    res.status(201).json({
      message: 'Invite created',
      invite: {
        code: invite.code,
        link: invite.link,
        expiresAt: invite.expiresAt,
        maxUses: invite.maxUses,
      },
    });
  } catch (error) {
    console.error('Generate invite error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// POST /api/invites/send-email — Send invite via email
export const sendEmailInvite = async (req, res) => {
  try {
    const { testId, emails } = req.body;

    if (!emails || !Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({ message: 'Emails array is required' });
    }

    if (emails.length > 50) {
      return res.status(400).json({ message: 'Maximum 50 emails per request' });
    }

    const test = await Test.findById(testId).populate('createdBy', 'name');
    if (!test) {
      return res.status(404).json({ message: 'Test not found' });
    }

    if (test.createdBy._id.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Get or create invite
    let invite = await Invite.findOne({ testId, createdBy: req.user.id }).sort({ createdAt: -1 });
    if (!invite) {
      const code = await generateInviteCode();
      const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
      invite = await Invite.create({
        testId,
        code,
        link: `${clientUrl}/join/${code}`,
        createdBy: req.user.id,
        expiresAt: test.endTime || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });
    }

    // Send email to each address
    const results = [];
    for (const email of emails) {
      const targetEmail = email.trim();
      try {
        const emailResult = await sendInviteEmail(
          targetEmail,
          req.user.name,
          test,
          invite.code,
          invite.link
        );

        // sendInviteEmail returns null on failure — track accurately
        if (emailResult) {
          results.push({ email: targetEmail, status: 'sent' });
        } else {
          results.push({ email: targetEmail, status: 'failed', reason: 'Rejected by email provider or duplicate' });
        }

        // If user exists on platform, send in-app notification too
        const existingUser = await User.findOne({ email: targetEmail.toLowerCase() }, '_id');
        if (existingUser) {
          // Build a rich metadata payload so the client can show full test info
          const startFormatted = test.startTime
            ? new Date(test.startTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
            : null;
          const endFormatted = test.endTime
            ? new Date(test.endTime).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
            : null;

          await createNotification({
            userId: existingUser._id,
            type: 'test_invite',
            title: `Test Invitation: ${test.title}`,
            message: `${req.user.name} invited you to take "${test.title}" — ${test.duration} min, ${test.totalQuestions} questions${startFormatted ? `. Starts: ${startFormatted}` : ''}`,
            actionUrl: `/join/${invite.code}`,
            metadata: {
              testId,
              inviteCode: invite.code,
              testTitle: test.title,
              duration: test.duration,
              totalQuestions: test.totalQuestions || 0,
              totalMarks: test.totalMarks || 0,
              startTime: test.startTime || null,
              endTime: test.endTime || null,
              inviterName: req.user.name,
              description: test.description ? test.description.substring(0, 200) : '',
            },
          });
        }
      } catch (error) {
        results.push({ email: targetEmail, status: 'failed', reason: error.message || 'Unknown error occurred' });
      }
    }

    res.json({ message: 'Invites processed', results });
  } catch (error) {
    console.error('Send email invite error:', error);
    res.status(500).json({ message: error.message || 'Server error' });
  }
};

// GET /api/invites/test/:testId — Get invites for a test
export const getTestInvites = async (req, res) => {
  try {
    const invites = await Invite.find({ testId: req.params.testId })
      .sort({ createdAt: -1 })
      .populate('usedBy', 'name email')
      .lean();

    res.json({ invites });
  } catch (error) {
    console.error('Get invites error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// DELETE /api/invites/:id — Revoke invite
export const revokeInvite = async (req, res) => {
  try {
    const invite = await Invite.findById(req.params.id);
    if (!invite) {
      return res.status(404).json({ message: 'Invite not found' });
    }

    if (invite.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    await Invite.findByIdAndDelete(req.params.id);
    res.json({ message: 'Invite revoked' });
  } catch (error) {
    console.error('Revoke invite error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
