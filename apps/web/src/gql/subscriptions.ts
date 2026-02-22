import { gql } from '@apollo/client';

export const FEEDBACK_ADDED = gql`
  subscription FeedbackAdded($eventId: ID!) {
    feedbackAdded(eventId: $eventId) {
      id
      eventId
      text
      rating
      createdAt
    }
  }
`;