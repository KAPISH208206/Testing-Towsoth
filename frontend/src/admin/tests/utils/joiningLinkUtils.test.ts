import { describe, expect, it } from 'vitest';
import {
  formatExpiryTime,
  getStatusLabel,
  validateEmail,
  validatePassword,
  validatePhone,
} from '../../utils/joiningLinkUtils';

describe('joiningLinkUtils', () => {
  it('validates password rules', () => {
    expect(validatePassword('weak').isValid).toBe(false);
    expect(validatePassword('StrongPass1').isValid).toBe(true);
  });

  it('validates email and phone format', () => {
    expect(validateEmail('not-an-email').isValid).toBe(false);
    expect(validateEmail('admin@example.com').isValid).toBe(true);

    expect(validatePhone('12345').isValid).toBe(false);
    expect(validatePhone('9876543210').isValid).toBe(true);
  });

  it('formats expiry text and status labels', () => {
    const futureDate = new Date(Date.now() + 60 * 60 * 1000);

    expect(formatExpiryTime(futureDate)).toContain('remaining');
    expect(getStatusLabel('joining-pending')).toBe('Joining Pending');
  });
});
