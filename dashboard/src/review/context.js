import { createContext, useContext } from 'react';

// Review mode (dev preview only). The default means "not in review mode": the published site never leaves it.
export const OFF = { available: false };
export const ReviewContext = createContext(OFF);
export const useReview = () => useContext(ReviewContext);
