export function calculateAge(
  birthDate: Date,
  atDate: Date = new Date(),
): number {
  let age = atDate.getFullYear() - birthDate.getFullYear();
  const atMonth = atDate.getMonth();
  const atDay = atDate.getDate();
  const birthMonth = birthDate.getMonth();
  const birthDay = birthDate.getDate();
  if (atMonth < birthMonth || (atMonth === birthMonth && atDay < birthDay)) {
    age -= 1;
  }
  return age < 0 ? 0 : age;
}
