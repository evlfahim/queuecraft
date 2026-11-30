export type Priority = 'low' | 'medium' | 'high';

export interface Task {
  id: string;
  title: string;
  done: boolean;
  due?: string; // ISO date (YYYY-MM-DD) or datetime
  tags: string[];
  project?: string;
  priority: Priority;
  waitingOn?: string;
  source: 'todo' | 'note' | 'calendar';
  sourceFile?: string;
  createdAt?: string;
  scheduled?: string; // ISO date
  notes?: string;
}

export interface Note {
  id: string;
  title: string;
  path: string;
  tags: string[];
  project?: string;
  body: string;
  tasks: Task[];
  createdAt?: string;
  modifiedAt?: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: string; // ISO datetime
  end?: string;
  allDay: boolean;
  location?: string;
  tags: string[];
  project?: string;
  notes?: string;
}

export interface QueueItem {
  kind: 'task' | 'note' | 'event';
  id: string;
  title: string;
  due?: string;
  tags: string[];
  project?: string;
  priority: Priority;
  waitingOn?: string;
  source: 'todo' | 'note' | 'calendar';
  sourceFile?: string;
  done: boolean;
  raw: Task | Note | CalendarEvent;
}
