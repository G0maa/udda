/** Topic carrying the new-notification ping for one user. */
export const notificationTopics = {
  created: (userUuid: string) => `user.${userUuid}.notification.created`,
}
