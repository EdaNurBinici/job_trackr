const text = (tr: string, en: string) => (localStorage.getItem('language') === 'en' ? en : tr);
export interface PasswordValidation {
  isValid: boolean;
  errors: string[];
  strength: 'weak' | 'medium' | 'strong';
  requirements: {
    minLength: boolean;
    hasUpperCase: boolean;
    hasLowerCase: boolean;
    hasNumber: boolean;
    hasSpecialChar: boolean;
  };
}
export const validatePassword = (password: string): PasswordValidation => {
  const errors: string[] = [];
  let strength: 'weak' | 'medium' | 'strong' = 'weak';
  const minLength = password.length >= 8;
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
  if (!minLength) {
    errors.push(text('En az 8 karakter olmalı', 'At least 8 characters'));
  }
  if (!hasUpperCase) {
    errors.push(text('En az 1 büyük harf içermeli', 'At least 1 uppercase letter'));
  }
  if (!hasLowerCase) {
    errors.push(text('En az 1 küçük harf içermeli', 'At least 1 lowercase letter'));
  }
  if (!hasNumber) {
    errors.push(text('En az 1 rakam içermeli', 'At least 1 number'));
  }
  if (!hasSpecialChar) {
    errors.push(text('En az 1 özel karakter içermeli (!@#$%^&* vb.)', 'At least 1 special character (!@#$%^&* etc.)'));
  }
  const criteriaCount = [minLength, hasUpperCase, hasLowerCase, hasNumber, hasSpecialChar].filter(Boolean).length;
  if (criteriaCount >= 5) {
    strength = 'strong';
  } else if (criteriaCount >= 3) {
    strength = 'medium';
  }
  return {
    isValid: errors.length === 0,
    errors,
    strength,
    requirements: {
      minLength,
      hasUpperCase,
      hasLowerCase,
      hasNumber,
      hasSpecialChar,
    },
  };
};
export const getPasswordStrengthColor = (strength: 'weak' | 'medium' | 'strong'): string => {
  switch (strength) {
    case 'weak':
      return 'bg-red-500';
    case 'medium':
      return 'bg-yellow-500';
    case 'strong':
      return 'bg-green-500';
  }
};
export const getPasswordStrengthText = (strength: 'weak' | 'medium' | 'strong'): string => {
  switch (strength) {
    case 'weak':
      return text('Zayıf', 'Weak');
    case 'medium':
      return text('Orta', 'Medium');
    case 'strong':
      return text('Güçlü', 'Strong');
  }
};
