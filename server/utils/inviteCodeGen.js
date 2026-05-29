import crypto from 'crypto';
import Invite from '../models/Invite.js';

/**
 * Generate a unique 6-character alphanumeric invite code
 */
export async function generateInviteCode(maxAttempts = 10) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Removed confusing chars: I,O,0,1

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let code = '';
    const randomBytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      code += chars[randomBytes[i] % chars.length];
    }

    // Check uniqueness
    const existing = await Invite.findOne({ code });
    if (!existing) {
      return code;
    }
  }

  throw new Error('Failed to generate unique invite code after multiple attempts');
}

export default generateInviteCode;
