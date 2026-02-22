import { gql } from '@apollo/client';

export const GET_EVENTS = gql`
  query GetEvents {
    events {
      id
      name
    }
  }
`;

export const GET_FEEDBACK = gql`
  query GetFeedback(
    $eventId: ID!
    $filter: FeedbackFilter
    $pagination: FeedbackPageInput
  ) {
    feedback(eventId: $eventId, filter: $filter, pagination: $pagination) {
      items {
        id
        eventId
        text
        rating
        createdAt
      }
      total
      hasMore
    }
  }
`;