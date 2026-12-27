import { formatPhone, maskPhone, normalizeBdPhone } from './sms.service';

describe('Bangladeshi phone numbers', () => {
  it.each([
    ['01712345678', '8801712345678'],
    ['01712-345678', '8801712345678'],
    ['+880 1712-345678', '8801712345678'],
    ['8801712345678', '8801712345678'],
    ['1712345678', '8801712345678'],
    ['01312345678', '8801312345678'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeBdPhone(input)).toBe(expected);
  });

  it.each([
    '',
    '12345',
    '01212345678',
    '0171234567',
    '017123456789',
    '+44 7700 900123',
    null,
    undefined,
  ])('refuses %p', (input) => {
    expect(normalizeBdPhone(input)).toBeNull();
  });

  it('formats and masks for display', () => {
    expect(formatPhone('8801712345678')).toBe('01712-345678');
    expect(maskPhone('8801712345678')).toBe('01712-xxx678');
  });
});
