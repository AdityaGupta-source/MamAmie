// The browser cannot schedule daily local reminders, so there is nothing to sync.
export async function syncLocalReminders() {
  return { scheduled: 0, unsupported: true };
}

export async function cancelLocalReminders() {}
