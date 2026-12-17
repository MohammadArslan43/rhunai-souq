import { useState } from 'react';
import { FieldErrors } from '@/utils/validation';

export function useAuthForm<T extends object>(initialValues: T) {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<FieldErrors<T>>({});
  const [submitting, setSubmitting] = useState(false);

  const updateField = <K extends keyof T>(field: K, value: T[K]) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => {
      if (!prev[field]) return prev;
      return { ...prev, [field]: undefined };
    });
  };

  return {
    values,
    errors,
    setErrors,
    submitting,
    setSubmitting,
    updateField,
  };
}
