export interface Feedback {
  id: string;
  eventId: string;
  text: string;
  rating: number;
  createdAt: string; // ISO 8601
}