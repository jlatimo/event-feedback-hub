export const typeDefs = /* GraphQL */ `
  type Event {
    id: ID!
    name: String!
  }

  type Feedback {
    id: ID!
    eventId: ID!
    text: String!
    rating: Int!
    createdAt: String!
  }

  """
  Filter by exact rating OR a min/max range. Combining both is a validation error.
  """
  input FeedbackFilter {
    rating: Int
    minRating: Int
    maxRating: Int
  }

  """Offset-based pagination. limit is capped at 50 server-side."""
  input FeedbackPageInput {
    limit: Int
    offset: Int
  }

  type FeedbackConnection {
    items: [Feedback!]!
    total: Int!
    hasMore: Boolean!
  }

  input SubmitFeedbackInput {
    eventId: ID!
    """1 to 1000 characters"""
    text: String!
    """Integer 1 to 5"""
    rating: Int!
  }

  type Query {
    events: [Event!]!
    feedback(
      eventId: ID!
      filter: FeedbackFilter
      pagination: FeedbackPageInput
    ): FeedbackConnection!
  }

  type Mutation {
    submitFeedback(input: SubmitFeedbackInput!): Feedback!
  }

  type Subscription {
    """Server-side filtered by eventId — clients only receive their event's feedback."""
    feedbackAdded(eventId: ID!): Feedback!
  }
`;