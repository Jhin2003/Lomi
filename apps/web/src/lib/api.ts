import type {
  AccountCard,
  AiChatMessage,
  AiTalkRagContext,
  AiTalkStatus,
  CalendarEvent,
  DailyCheckIn,
  DashboardOverview,
  FinanceSummary,
  Goal,
  Habit,
  Investment,
  Note,
  NoteGraphPayload,
  PhysicalAsset,
  Task,
  User,
} from './types';

export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (Array.isArray(data?.message)) {
        message = data.message.join(', ');
      } else if (typeof data?.message === 'string') {
        message = data.message;
      }
    } catch {
      // keep default message
    }
    throw new ApiError(message, res.status);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const authApi = {
  register: (body: { name: string; email: string; password: string }) =>
    request<{ accessToken: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    request<{ accessToken: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
  me: () => request<User>('/auth/me'),
};

export const dashboardApi = {
  overview: () => request<DashboardOverview>('/dashboard/overview'),
};

export const financeApi = {
  summary: () => request<FinanceSummary>('/finance/summary'),
  listAccounts: () => request<AccountCard[]>('/finance/accounts'),
  createAccount: (body: Partial<AccountCard>) =>
    request<AccountCard>('/finance/accounts', { method: 'POST', body: JSON.stringify(body) }),
  updateAccount: (id: string, body: Partial<AccountCard>) =>
    request<AccountCard>(`/finance/accounts/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteAccount: (id: string) =>
    request<AccountCard>(`/finance/accounts/${id}`, { method: 'DELETE' }),

  listAssets: () => request<PhysicalAsset[]>('/finance/assets'),
  uploadAssetImage: async (file: File): Promise<{ imageUrl: string }> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_URL}/finance/assets/upload`, {
      method: 'POST',
      body: formData,
      credentials: 'include',
    });
    if (!res.ok) {
      let message = `Upload failed (${res.status})`;
      try {
        const data = await res.json();
        if (typeof data?.message === 'string') message = data.message;
        else if (Array.isArray(data?.message)) message = data.message.join(', ');
      } catch {
        // fallback
      }
      throw new ApiError(message, res.status);
    }
    return res.json() as Promise<{ imageUrl: string }>;
  },
  createAsset: (body: Partial<PhysicalAsset>) =>
    request<PhysicalAsset>('/finance/assets', { method: 'POST', body: JSON.stringify(body) }),
  updateAsset: (id: string, body: Partial<PhysicalAsset>) =>
    request<PhysicalAsset>(`/finance/assets/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteAsset: (id: string) =>
    request<PhysicalAsset>(`/finance/assets/${id}`, { method: 'DELETE' }),

  listInvestments: () => request<Investment[]>('/finance/investments'),
  createInvestment: (body: Partial<Investment>) =>
    request<Investment>('/finance/investments', { method: 'POST', body: JSON.stringify(body) }),
  updateInvestment: (id: string, body: Partial<Investment>) =>
    request<Investment>(`/finance/investments/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteInvestment: (id: string) =>
    request<Investment>(`/finance/investments/${id}`, { method: 'DELETE' }),
};

export const calendarApi = {
  listEvents: (start?: string, end?: string) => {
    const params = new URLSearchParams();
    if (start) params.set('start', start);
    if (end) params.set('end', end);
    const qs = params.toString();
    return request<CalendarEvent[]>(`/calendar/events${qs ? `?${qs}` : ''}`);
  },
  createEvent: (body: Partial<CalendarEvent>) =>
    request<CalendarEvent>('/calendar/events', { method: 'POST', body: JSON.stringify(body) }),
  updateEvent: (id: string, body: Partial<CalendarEvent>) =>
    request<CalendarEvent>(`/calendar/events/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteEvent: (id: string) =>
    request<CalendarEvent>(`/calendar/events/${id}`, { method: 'DELETE' }),
};

export const tasksApi = {
  listTasks: () => request<Task[]>('/tasks'),
  createTask: (body: Partial<Task>) =>
    request<Task>('/tasks', { method: 'POST', body: JSON.stringify(body) }),
  updateTask: (id: string, body: Partial<Task>) =>
    request<Task>(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteTask: (id: string) => request<Task>(`/tasks/${id}`, { method: 'DELETE' }),

  listGoals: () => request<Goal[]>('/tasks/goals'),
  createGoal: (body: Partial<Goal>) =>
    request<Goal>('/tasks/goals', { method: 'POST', body: JSON.stringify(body) }),
  updateGoal: (id: string, body: Partial<Goal>) =>
    request<Goal>(`/tasks/goals/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteGoal: (id: string) => request<Goal>(`/tasks/goals/${id}`, { method: 'DELETE' }),
};

export const notesApi = {
  list: (
    q?: string,
    tag?: string,
    folder?: string,
    sort?: 'updatedAt' | 'createdAt' | 'title',
  ) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (tag) params.set('tag', tag);
    if (folder) params.set('folder', folder);
    if (sort) params.set('sort', sort);
    const qs = params.toString();
    return request<Note[]>(`/notes${qs ? `?${qs}` : ''}`);
  },
  graph: () => request<NoteGraphPayload>('/notes/graph'),
  create: (body: Partial<Note>) =>
    request<Note>('/notes', { method: 'POST', body: JSON.stringify(body) }),
  update: (id: string, body: Partial<Note>) =>
    request<Note>(`/notes/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  remove: (id: string) => request<Note>(`/notes/${id}`, { method: 'DELETE' }),
};

export const lifestyleApi = {
  listHabits: () => request<Habit[]>('/lifestyle/habits'),
  createHabit: (body: { name: string; description?: string; color?: string; targetPerWeek?: number }) =>
    request<Habit>('/lifestyle/habits', { method: 'POST', body: JSON.stringify(body) }),
  updateHabit: (id: string, body: { name?: string; description?: string; color?: string; targetPerWeek?: number }) =>
    request<Habit>(`/lifestyle/habits/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteHabit: (id: string) => request<void>(`/lifestyle/habits/${id}`, { method: 'DELETE' }),
  toggleHabit: (id: string, date?: string) =>
    request<Habit>(`/lifestyle/habits/${id}/toggle`, {
      method: 'POST',
      body: JSON.stringify(date ? { date } : {}),
    }),

  listCheckIns: () => request<DailyCheckIn[]>('/lifestyle/check-ins'),
  upsertCheckIn: (body: { date?: string; mood: number; energy: number; sleepHours: number; reflection?: string }) =>
    request<DailyCheckIn>('/lifestyle/check-ins', { method: 'POST', body: JSON.stringify(body) }),
  deleteCheckIn: (id: string) => request<void>(`/lifestyle/check-ins/${id}`, { method: 'DELETE' }),
};

export const toolsApi = {
  aiStatus: () => request<AiTalkStatus>('/tools/ai-talk/status'),
  aiTalk: (
    messages: Pick<AiChatMessage, 'role' | 'content'>[],
    options?: { useNotes?: boolean; includeGraphContext?: boolean },
  ) =>
    request<{ model: string; message: AiChatMessage; ragContext?: AiTalkRagContext }>(
      '/tools/ai-talk',
      {
        method: 'POST',
        body: JSON.stringify({
          messages: messages.map(({ role, content }) => ({ role, content })),
          useNotes: options?.useNotes ?? false,
          includeGraphContext: options?.includeGraphContext ?? false,
        }),
      },
    ),
};
