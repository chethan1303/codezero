const passwordRules = [
  { id: 'length', label: 'At least 12 characters', test: (password) => password.length >= 12 },
  { id: 'lowercase', label: 'A lowercase letter', test: (password) => /[a-z]/.test(password) },
  { id: 'uppercase', label: 'An uppercase letter', test: (password) => /[A-Z]/.test(password) },
  { id: 'number', label: 'A number', test: (password) => /[0-9]/.test(password) },
  { id: 'symbol', label: 'A special character', test: (password) => /[^A-Za-z0-9\s]/.test(password) },
  { id: 'spaces', label: 'No spaces', test: (password) => !/\s/.test(password) },
  {
    id: 'max-bytes',
    label: 'No more than 72 UTF-8 bytes',
    test: (password) => new TextEncoder().encode(password).length <= 72,
  },
]

export function getPasswordStrength(password) {
  const rules = passwordRules.map((rule) => ({
    id: rule.id,
    label: rule.label,
    passed: rule.test(password),
  }))
  const score = rules.filter((rule) => rule.passed).length
  const label = password.length === 0
    ? 'Not entered'
    : score === rules.length
      ? 'Strong'
      : score >= 5
        ? 'Good'
        : score >= 3
          ? 'Fair'
          : 'Weak'

  return {
    rules,
    score,
    label,
    isStrong: score === rules.length,
    maxScore: rules.length,
  }
}
