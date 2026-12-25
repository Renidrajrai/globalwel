// Only explicit, current candidate photos are reusable across applications.
export const profilePhoto = {
  documents: {
    where: { documentType: 'PROFILE_PHOTO', isCurrent: true,
      storedFile: { mimeType: { in: ['image/jpeg', 'image/png'] } } },
    orderBy: { versionNumber: 'desc' as const },
    take: 1,
    select: { storedFileId: true },
  },
};
