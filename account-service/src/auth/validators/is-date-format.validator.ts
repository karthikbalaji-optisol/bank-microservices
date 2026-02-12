import { registerDecorator, ValidationOptions } from 'class-validator';

/**
 * Custom class-validator decorator that validates a string is
 * in strict dd-mm-yyyy format and represents a real calendar date.
 *
 * Examples:
 *   "15-06-1990" → valid
 *   "31-02-2000" → invalid (Feb 31 doesn't exist)
 *   "1-6-1990"   → invalid (must be zero-padded)
 */
export function IsDateFormat(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isDateFormat',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} must be a valid date in dd-mm-yyyy format`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string') return false;

          const regex = /^(\d{2})-(\d{2})-(\d{4})$/;
          const match = value.match(regex);
          if (!match) return false;

          const day = parseInt(match[1], 10);
          const month = parseInt(match[2], 10);
          const year = parseInt(match[3], 10);

          // Basic range checks
          if (month < 1 || month > 12) return false;
          if (day < 1 || day > 31) return false;
          if (year < 1900 || year > new Date().getFullYear()) return false;

          // Verify the date is real (e.g., Feb 30 would fail)
          const date = new Date(Date.UTC(year, month - 1, day));
          return (
            date.getUTCFullYear() === year &&
            date.getUTCMonth() === month - 1 &&
            date.getUTCDate() === day
          );
        },
      },
    });
  };
}
