import { validate } from 'class-validator';
import { StrongPassword } from './password';

class Form {
  @StrongPassword()
  password!: string;
}

const errors = async (password: string) => {
  const form = new Form();
  form.password = password;
  return (await validate(form)).length;
};

describe('password rule', () => {
  it('accepts 8+ characters with letters and numbers', async () => {
    expect(await errors('Review1234')).toBe(0);
    expect(await errors('dhaka2026')).toBe(0);
  });

  it.each(['short1', 'onlyletters', '1234567890', 'a'.repeat(70) + '123'])(
    'refuses %p',
    async (pw) => {
      expect(await errors(pw)).toBeGreaterThan(0);
    },
  );
});
