import { isValidCustomerEmail, isValidCustomerPhone, normalizeCustomerEmail, normalizeCustomerPhone } from "./customerAuth";

type RegistrationContact = { first_name: string; last_name: string; phone?: string | null; email?: string | null };

export function normalizeRegistrationNamePart(value: unknown) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

function differsByOneCharacter(left: string, right: string) {
  if (left.length > right.length) [left, right] = [right, left];
  if (right.length - left.length > 1) return false;
  let index = 0;
  while (index < left.length && left[index] === right[index]) index++;
  return left.slice(index + (left.length === right.length ? 1 : 0)) === right.slice(index + 1);
}

export function findDuplicateRegistration<T extends RegistrationContact>(candidate: RegistrationContact, activeRows: T[]): T | undefined {
  const names = (row: RegistrationContact) => [row.first_name, row.last_name].map(value =>
    normalizeRegistrationNamePart(value).normalize("NFC").toLowerCase(),
  );
  const [first, last] = names(candidate);
  const email = normalizeCustomerEmail(candidate.email);
  const phone = normalizeCustomerPhone(candidate.phone);
  const matchContact = isValidCustomerEmail(email) && isValidCustomerPhone(phone);
  return activeRows.find(row => {
    const [existingFirst, existingLast] = names(row);
    if (first === existingFirst && last === existingLast) return true;
    if (!matchContact || normalizeCustomerEmail(row.email) !== email || normalizeCustomerPhone(row.phone) !== phone) return false;
    return (first === existingFirst && differsByOneCharacter(last, existingLast)) ||
      (last === existingLast && differsByOneCharacter(first, existingFirst));
  });
}
