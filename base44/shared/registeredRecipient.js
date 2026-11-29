export async function registeredEmail(base44, userId) {
  if (typeof userId !== 'string' || !userId) return null;
  const account = await base44.asServiceRole.entities.User.get(userId).catch((error) => error.status === 404 ? null : Promise.reject(error));
  return account?.email || null;
}