export interface Event {
  id: string;
  name: string;
}

export interface Feedback {
  id: string;
  eventId: string;
  text: string;
  rating: number;
  createdAt: string;
}

export interface FeedbackConnection {
  items: Feedback[];
  total: number;
  hasMore: boolean;
}